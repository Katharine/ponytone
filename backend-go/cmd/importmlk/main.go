package main

import (
	"archive/tar"
	"bufio"
	"compress/bzip2"
	"compress/gzip"
	"context"
	"flag"
	"fmt"
	"io"
	"log"
	"math"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"ponytone/pkg/db"
	"ponytone/pkg/models"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/hajimehoshi/go-mp3"
)

// S3Config holds connection options for uploading to S3 or S3-compatible storage
type S3Config struct {
	Bucket          string
	Endpoint        string
	ForcePathStyle  bool
	AccessKeyID     string
	SecretAccessKey string
	Region          string
}

// decodeToUTF8 attempts to decode data as UTF-8; if it contains invalid sequences, it falls back to ISO-8859-1 (Latin-1).
func decodeToUTF8(data []byte) string {
	if utf8.Valid(data) {
		return string(data)
	}
	// Fallback to ISO-8859-1 (decode each byte to the same rune index)
	runes := make([]rune, len(data))
	for i, b := range data {
		runes[i] = rune(b)
	}
	return string(runes)
}

// parseSongTxt parses the headers (lines starting with #) of an UltraStar note file.
func parseSongTxt(content []byte) map[string]string {
	decoded := decodeToUTF8(content)
	fields := make(map[string]string)
	lines := strings.Split(decoded, "\n")
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if len(line) <= 1 {
			continue
		}
		if line[0] == '#' {
			parts := strings.SplitN(line[1:], ":", 2)
			if len(parts) == 2 {
				key := strings.ToUpper(strings.TrimSpace(parts[0]))
				val := strings.TrimSpace(parts[1])
				fields[key] = val
			}
		}
	}
	if len(fields) == 0 {
		return nil
	}
	return fields
}

// getMp3Duration calculates the duration of an MP3 file in seconds using go-mp3.
func getMp3Duration(filePath string) (float64, error) {
	file, err := os.Open(filePath)
	if err != nil {
		return 0, err
	}
	defer file.Close()

	decoder, err := mp3.NewDecoder(file)
	if err != nil {
		return 0, err
	}

	// Each sample is 4 bytes (16-bit, stereo/2-channels)
	const sampleSize = 4
	numSamples := decoder.Length() / sampleSize
	if numSamples <= 0 {
		return 0, fmt.Errorf("could not determine length of mp3")
	}

	duration := float64(numSamples) / float64(decoder.SampleRate())
	return duration, nil
}

// parseUpdatedDate parses the updated timestamp with multiple layout fallbacks.
func parseUpdatedDate(val string) *time.Time {
	val = strings.TrimSpace(val)
	if val == "" {
		return nil
	}
	layouts := []string{
		"2006-01-02",
		"02-01-2006",
		"02.01.2006",
		"02/01/2006",
		"2006/01/02",
		"02-Jan-2006",
		"02 Jan 2006",
		"Jan-02-2006",
		"Jan 02, 2006",
		time.RFC3339,
		"2006-01-02 15:04:05",
	}
	for _, layout := range layouts {
		if t, err := time.Parse(layout, val); err == nil {
			return &t
		}
	}
	log.Printf("Warning: couldn't parse date %q, skipping updated field", val)
	return nil
}

// downloadToTempFile streams a URL body to a temporary local file.
func downloadToTempFile(url string) (string, error) {
	log.Printf("Downloading tarball from: %s", url)
	resp, err := http.Get(url)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("HTTP error: %s", resp.Status)
	}

	tmpFile, err := os.CreateTemp("", "importmlk-*.tar")
	if err != nil {
		return "", err
	}
	defer tmpFile.Close()

	_, err = io.Copy(tmpFile, resp.Body)
	if err != nil {
		os.Remove(tmpFile.Name())
		return "", err
	}

	return tmpFile.Name(), nil
}

// untar extracts a tar file stream into the target directory, supporting gzip/bzip2 decompression.
func untar(tarPath, targetDir string) error {
	file, err := os.Open(tarPath)
	if err != nil {
		return err
	}
	defer file.Close()

	br := bufio.NewReader(file)
	magic, err := br.Peek(3)
	if err != nil && err != io.EOF {
		return err
	}

	var decompressor io.Reader = br
	if len(magic) >= 2 && magic[0] == 0x1f && magic[1] == 0x8b {
		gz, err := gzip.NewReader(br)
		if err != nil {
			return err
		}
		defer gz.Close()
		decompressor = gz
	} else if len(magic) >= 3 && magic[0] == 'B' && magic[1] == 'Z' && magic[2] == 'h' {
		decompressor = bzip2.NewReader(br)
	}

	tr := tar.NewReader(decompressor)
	for {
		header, err := tr.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			return err
		}

		// Avoid path traversal
		cleanedPath := filepath.Clean(header.Name)
		if strings.HasPrefix(cleanedPath, "..") || strings.HasPrefix(cleanedPath, "/") {
			continue
		}

		targetPath := filepath.Join(targetDir, cleanedPath)
		switch header.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(targetPath, 0755); err != nil {
				return err
			}
		case tar.TypeReg:
			if err := os.MkdirAll(filepath.Dir(targetPath), 0755); err != nil {
				return err
			}
			outFile, err := os.OpenFile(targetPath, os.O_CREATE|os.O_RDWR|os.O_TRUNC, header.FileInfo().Mode())
			if err != nil {
				return err
			}
			if _, err := io.Copy(outFile, tr); err != nil {
				outFile.Close()
				return err
			}
			outFile.Close()
		}
	}

	return nil
}

// uploadToS3 uploads a single file to S3-compatible storage.
func uploadToS3(ctx context.Context, s3Cfg S3Config, localPath, s3Key, contentType string) error {
	file, err := os.Open(localPath)
	if err != nil {
		return err
	}
	defer file.Close()

	var cfg aws.Config
	if s3Cfg.AccessKeyID != "" && s3Cfg.SecretAccessKey != "" {
		cfg, err = config.LoadDefaultConfig(ctx,
			config.WithRegion(s3Cfg.Region),
			config.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(s3Cfg.AccessKeyID, s3Cfg.SecretAccessKey, "")),
		)
	} else {
		cfg, err = config.LoadDefaultConfig(ctx,
			config.WithRegion(s3Cfg.Region),
		)
	}
	if err != nil {
		return err
	}

	client := s3.NewFromConfig(cfg, func(o *s3.Options) {
		if s3Cfg.Endpoint != "" {
			o.BaseEndpoint = aws.String(s3Cfg.Endpoint)
		}
		o.UsePathStyle = s3Cfg.ForcePathStyle
	})

	log.Printf("Uploading %s to s3://%s/%s (Type: %s)", localPath, s3Cfg.Bucket, s3Key, contentType)
	_, err = client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(s3Cfg.Bucket),
		Key:         aws.String(s3Key),
		Body:        file,
		ContentType: aws.String(contentType),
		ACL:         "public-read",
	})
	return err
}

// copyFileToLocalDir copies a local file to a target path on the local filesystem.
func copyFileToLocalDir(srcPath, destDir, filename string) error {
	if err := os.MkdirAll(destDir, 0755); err != nil {
		return err
	}
	destPath := filepath.Join(destDir, filename)
	log.Printf("Copying %s to %s", srcPath, destPath)

	src, err := os.Open(srcPath)
	if err != nil {
		return err
	}
	defer src.Close()

	dest, err := os.OpenFile(destPath, os.O_CREATE|os.O_RDWR|os.O_TRUNC, 0644)
	if err != nil {
		return err
	}
	defer dest.Close()

	_, err = io.Copy(dest, src)
	return err
}

func main() {
	flag.Usage = func() {
		fmt.Fprintf(os.Stderr, "Usage: %s <tarball-url-or-filepath> [database-url]\n", os.Args[0])
		flag.PrintDefaults()
	}
	flag.Parse()

	args := flag.Args()
	if len(args) < 1 {
		flag.Usage()
		os.Exit(1)
	}

	tarInput := args[0]

	// Handle optional Database URL argument override
	if len(args) >= 2 {
		os.Setenv("DATABASE_URL", args[1])
	}

	// 1. Initialize Database
	gormDB, err := db.InitDB()
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	// Verify that a storage upload destination is configured before starting
	s3Endpoint := os.Getenv("S3_ENDPOINT")
	if s3Endpoint == "" {
		s3Endpoint = os.Getenv("AWS_S3_ENDPOINT")
	}
	hasS3Env := os.Getenv("AWS_ACCESS_KEY_ID") != "" || os.Getenv("AWS_PROFILE") != "" || s3Endpoint != ""
	localAssetsDir := os.Getenv("LOCAL_ASSETS_DIR")

	if !hasS3Env && localAssetsDir == "" {
		log.Fatalf("Error: No S3 configuration (AWS_ACCESS_KEY_ID/S3_ENDPOINT) or LOCAL_ASSETS_DIR environment variables specified. A storage destination must be configured to upload song files.")
	}

	// 2. Resolve Tarball Path
	var localTarPath string
	if strings.HasPrefix(tarInput, "http://") || strings.HasPrefix(tarInput, "https://") {
		tmpPath, err := downloadToTempFile(tarInput)
		if err != nil {
			log.Fatalf("Failed to download tarball: %v", err)
		}
		defer os.Remove(tmpPath)
		localTarPath = tmpPath
	} else {
		localTarPath = tarInput
	}

	// 3. Extract Tarball to a Temporary Directory
	tempDir, err := os.MkdirTemp("", "importmlk-extract-*")
	if err != nil {
		log.Fatalf("Failed to create temp extraction directory: %v", err)
	}
	defer os.RemoveAll(tempDir)

	log.Printf("Extracting tarball to: %s", tempDir)
	if err := untar(localTarPath, tempDir); err != nil {
		log.Fatalf("Failed to extract tarball: %v", err)
	}

	// 4. Find the note/lyrics (.txt) file
	var txtPath string
	err = filepath.Walk(tempDir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if !info.IsDir() && strings.HasSuffix(strings.ToLower(info.Name()), ".txt") && !strings.HasPrefix(info.Name(), "._") {
			txtPath = path
			return filepath.SkipAll
		}
		return nil
	})
	if err != nil {
		log.Fatalf("Error scanning extracted files: %v", err)
	}

	if txtPath == "" {
		log.Fatalf("Error: No song lyric/notes text file found in the archive.")
	}

	log.Printf("Found song text file: %s", txtPath)

	// 5. Parse Notes Text
	txtBytes, err := os.ReadFile(txtPath)
	if err != nil {
		log.Fatalf("Failed to read song text file: %v", err)
	}

	parsed := parseSongTxt(txtBytes)
	if parsed == nil {
		log.Fatalf("Failed to parse header commands from the note file.")
	}

	title, okTitle := parsed["TITLE"]
	artist, okArtist := parsed["ARTIST"]
	mp3Filename, okMp3 := parsed["MP3"]
	coverFilename, okCover := parsed["COVER"]

	if !okTitle || !okArtist || !okMp3 || !okCover {
		log.Fatalf("Missing required fields (TITLE, ARTIST, MP3, COVER) in note headers.")
	}

	songDir := filepath.Dir(txtPath)
	mp3Path := filepath.Join(songDir, mp3Filename)

	// Verify that the companion MP3 file actually exists
	if _, err := os.Stat(mp3Path); os.IsNotExist(err) {
		log.Fatalf("Missing declared MP3 file in tarball: %s", mp3Filename)
	}

	// Calculate Song Duration
	var duration float64
	if endStr, ok := parsed["END"]; ok {
		if endMs, err := strconv.ParseFloat(endStr, 64); err == nil {
			duration = endMs / 1000.0
		}
	}
	if duration <= 0 {
		mp3Dur, err := getMp3Duration(mp3Path)
		if err != nil {
			log.Fatalf("Failed to parse MP3 duration for %s: %v", mp3Filename, err)
		}
		duration = mp3Dur
	}
	if startStr, ok := parsed["START"]; ok {
		startStr = strings.ReplaceAll(startStr, ",", ".")
		if startSec, err := strconv.ParseFloat(startStr, 64); err == nil {
			duration -= startSec
		}
	}
	if duration < 0 {
		duration = 0
	}
	lengthSec := int(math.Round(duration))

	// Genre and language fallbacks
	genre := parsed["GENRE"]
	if genre == "" {
		genre = "Pony"
	}
	language := parsed["LANGUAGE"]
	if language == "" {
		language = "English"
	}

	var transcriber *string
	if creator, ok := parsed["CREATOR"]; ok && creator != "" {
		transcriber = &creator
	}

	songYear := parseSongYear(parsed["YEAR"])
	updated := parseUpdatedDate(parsed["UPDATED"])

	// Check Duet Parts
	var duetParts models.StringArray
	p1, okP1 := parsed["P1"]
	p2, okP2 := parsed["P2"]
	if okP1 && okP2 && p1 != "" && p2 != "" {
		duetParts = models.StringArray{p1, p2}
	}

	// Preview start
	var previewStart *int
	if val, ok := parsed["PREVIEWSTART"]; ok {
		val = strings.ReplaceAll(val, ",", ".")
		if f, err := strconv.ParseFloat(strings.TrimSpace(val), 64); err == nil {
			p := int(math.Round(f))
			previewStart = &p
		}
	}

	// Is my little karaoke comment check
	isMlk := false
	if comment, ok := parsed["COMMENT"]; ok {
		if strings.Contains(strings.ToLower(comment), "mylittlekaraoke") {
			isMlk = true
		}
	}

	// 6. Save Song Metadata via GORM
	songModel := models.Song{
		Title:        title,
		Artist:       artist,
		Genre:        genre,
		Language:     language,
		Transcriber:  transcriber,
		SongYear:     songYear,
		IsMlk:        isMlk,
		Length:       lengthSec,
		PreviewStart: previewStart,
		Parts:        duetParts,
		CoverImage:   coverFilename,
		Updated:      updated,
	}

	log.Printf("Inserting song %q - %q into database...", title, artist)
	if err := gormDB.Create(&songModel).Error; err != nil {
		log.Fatalf("Failed to create song database record: %v", err)
	}

	songID := songModel.ID
	log.Printf("Successfully saved song with database ID: %d", songID)

	// 7. S3 or Local Filesystem Uploads
	s3Bucket := os.Getenv("S3_BUCKET")
	if s3Bucket == "" {
		s3Bucket = "music.ponytone.online"
	}

	s3Endpoint = os.Getenv("S3_ENDPOINT")
	if s3Endpoint == "" {
		s3Endpoint = os.Getenv("AWS_S3_ENDPOINT")
	}

	forcePathStyle := true
	if val := os.Getenv("S3_FORCE_PATH_STYLE"); val == "false" {
		forcePathStyle = false
	}

	awsAccessKey := os.Getenv("AWS_ACCESS_KEY_ID")
	awsSecretKey := os.Getenv("AWS_SECRET_ACCESS_KEY")
	awsRegion := os.Getenv("AWS_REGION")
	if awsRegion == "" {
		awsRegion = "us-east-1"
	}

	hasS3Env = awsAccessKey != "" || os.Getenv("AWS_PROFILE") != "" || s3Endpoint != ""
	localAssetsDir = os.Getenv("LOCAL_ASSETS_DIR")

	if hasS3Env {
		s3Cfg := S3Config{
			Bucket:          s3Bucket,
			Endpoint:        s3Endpoint,
			ForcePathStyle:  forcePathStyle,
			AccessKeyID:     awsAccessKey,
			SecretAccessKey: awsSecretKey,
			Region:          awsRegion,
		}

		ctx := context.Background()

		// Helper to upload if file exists
		uploadIfExists := func(localFilename, s3Name, defaultMime string) {
			if localFilename == "" {
				return
			}
			localFilePath := filepath.Join(songDir, localFilename)
			if _, err := os.Stat(localFilePath); err == nil {
				contentType := guessMimeType(localFilename, defaultMime)
				s3Key := fmt.Sprintf("%d/%s", songID, s3Name)
				if err := uploadToS3(ctx, s3Cfg, localFilePath, s3Key, contentType); err != nil {
					log.Printf("Warning: Failed to upload %s to S3: %v", localFilename, err)
				}
			}
		}

		// Upload notes
		uploadIfExists(filepath.Base(txtPath), "notes.txt", "text/plain")
		// Upload MP3
		uploadIfExists(mp3Filename, mp3Filename, "audio/mpeg")
		// Upload Cover
		uploadIfExists(coverFilename, coverFilename, "image/png")
		// Upload Background
		if bg, ok := parsed["BACKGROUND"]; ok && bg != "" {
			uploadIfExists(bg, bg, "image/png")
		}
		// Upload Video
		if vid, ok := parsed["VIDEO"]; ok && vid != "" {
			uploadIfExists(vid, vid, "video/mp4")
		}
	} else if localAssetsDir != "" {
		log.Printf("No S3 configuration found. Storing files locally in: %s", localAssetsDir)
		destDir := filepath.Join(localAssetsDir, strconv.Itoa(int(songID)))

		copyIfExists := func(localFilename, destName string) {
			if localFilename == "" {
				return
			}
			localFilePath := filepath.Join(songDir, localFilename)
			if _, err := os.Stat(localFilePath); err == nil {
				if err := copyFileToLocalDir(localFilePath, destDir, destName); err != nil {
					log.Printf("Warning: Failed to copy %s locally: %v", localFilename, err)
				}
			}
		}

		// Copy notes
		copyIfExists(filepath.Base(txtPath), "notes.txt")
		// Copy MP3
		copyIfExists(mp3Filename, mp3Filename)
		// Copy Cover
		copyIfExists(coverFilename, coverFilename)
		// Copy Background
		if bg, ok := parsed["BACKGROUND"]; ok && bg != "" {
			copyIfExists(bg, bg)
		}
		// Copy Video
		if vid, ok := parsed["VIDEO"]; ok && vid != "" {
			copyIfExists(vid, vid)
		}
	} else {
		log.Printf("Warning: No S3 configuration (AWS_ACCESS_KEY_ID/S3_ENDPOINT) or LOCAL_ASSETS_DIR environment variables specified. Skipping file uploads (metadata-only mode).")
	}

	log.Println("Import task completed successfully!")
}

// parseSongYear formats the YEAR header string safely to *int
func parseSongYear(val string) *int {
	val = strings.TrimSpace(val)
	if val == "" {
		return nil
	}
	if y, err := strconv.Atoi(val); err == nil && y > 0 {
		return &y
	}
	return nil
}

// guessMimeType returns content type by extension, defaulting if unknown
func guessMimeType(filename string, defaultType string) string {
	ext := filepath.Ext(filename)
	t := mime.TypeByExtension(ext)
	if t != "" {
		return t
	}
	return defaultType
}
