package scoring

import (
	"testing"
)

func TestParseSongNotes(t *testing.T) {
	sampleNotes := `#TITLE:Test Song
#BPM:120,5
#GAP:1000
: 0 4 60 A
: 4 4 64 B
: 8 4 67 C
* 12 4 72 D
- 16
: 16 4 76 E
E`

	song, err := ParseSongNotes(sampleNotes)
	if err != nil {
		t.Fatalf("ParseSongNotes failed: %v", err)
	}

	if song.Title != "Test Song" {
		t.Errorf("Expected title 'Test Song', got '%s'", song.Title)
	}
	if song.Bpm != 120.5 {
		t.Errorf("Expected BPM 120.5, got %f", song.Bpm)
	}
	if song.Gap != 1000 {
		t.Errorf("Expected GAP 1000, got %d", song.Gap)
	}

	if len(song.Parts) != 1 {
		t.Fatalf("Expected 1 part, got %d", len(song.Parts))
	}

	part := song.Parts[0]
	// Should have 2 lines separated by '-'
	if len(part) != 2 {
		t.Fatalf("Expected 2 lines in part, got %d", len(part))
	}

	if len(part[0].Notes) != 4 {
		t.Errorf("Expected 4 notes in line 1, got %d", len(part[0].Notes))
	}

	lastNote := part[1].Notes[0]
	if lastNote.Pitch != 76 || lastNote.Text != "E" {
		t.Errorf("Expected last note pitch 76 and text 'E', got %d and '%s'", lastNote.Pitch, lastNote.Text)
	}
}

func TestCalculateScore(t *testing.T) {
	sampleNotes := `#TITLE:Test Song
#BPM:120
#GAP:0
: 0 4 60 A
: 4 4 62 B
* 8 4 64 C
E`

	song, err := ParseSongNotes(sampleNotes)
	if err != nil {
		t.Fatalf("ParseSongNotes failed: %v", err)
	}

	// Normal beat weight: 1. Golden beat weight: 2.
	// Total beats: 4 (normal) * 1 + 4 (normal) * 1 + 4 (golden) * 2 = 4 + 4 + 8 = 16 beats.
	// Score per beat: 10000 / 16 = 625.

	// Perfect match
	replay := []SungNote{
		{Time: 0, Note: 60},
		{Time: 1, Note: 60},
		{Time: 2, Note: 60},
		{Time: 3, Note: 60},

		{Time: 4, Note: 62},
		{Time: 5, Note: 62},
		{Time: 6, Note: 62},
		{Time: 7, Note: 62},

		{Time: 8, Note: 64},
		{Time: 9, Note: 64},
		{Time: 10, Note: 64},
		{Time: 11, Note: 64},
	}

	score := CalculateScore(song, 0, replay, "normal")
	if score != 10000 {
		t.Errorf("Expected perfect score 10000, got %d", score)
	}

	// Partial match, with some wrong notes, and pitch-shifted -5 match
	// 4 beats perfect at 60 (score = 4 * 625 = 2500)
	// 4 beats matching 62-5 = 57 (score = 4 * 625 = 2500)
	// 4 beats of golden matching incorrectly (score = 0)
	// Total expected score: 5000
	replayPartial := []SungNote{
		{Time: 0, Note: 60},
		{Time: 1, Note: 60},
		{Time: 2, Note: 60},
		{Time: 3, Note: 60},

		{Time: 4, Note: 57}, // matching 62 - 5 semitones
		{Time: 5, Note: 57},
		{Time: 6, Note: 57},
		{Time: 7, Note: 57},

		{Time: 8, Note: 67}, // incorrect
		{Time: 9, Note: 67},
		{Time: 10, Note: 67},
		{Time: 11, Note: 67},
	}

	scorePartial := CalculateScore(song, 0, replayPartial, "normal")
	if scorePartial != 5000 {
		t.Errorf("Expected partial score 5000, got %d", scorePartial)
	}

	// Test easy/hard with slight offsets
	// Let's create an offset replay with +2 semitones on all notes
	replayOffset2 := []SungNote{
		{Time: 0, Note: 62}, // 60 + 2
		{Time: 1, Note: 62},
		{Time: 2, Note: 62},
		{Time: 3, Note: 62},

		{Time: 4, Note: 64}, // 62 + 2
		{Time: 5, Note: 64},
		{Time: 6, Note: 64},
		{Time: 7, Note: 64},

		{Time: 8, Note: 66}, // 64 + 2
		{Time: 9, Note: 66},
		{Time: 10, Note: 66},
		{Time: 11, Note: 66},
	}

	// On easy difficulty, +2 semitone diff is allowed (diff <= 2 || diff >= 10). Should get 10000.
	scoreEasyOffset2 := CalculateScore(song, 0, replayOffset2, "easy")
	if scoreEasyOffset2 != 10000 {
		t.Errorf("Expected score 10000 on easy with +2 semitones, got %d", scoreEasyOffset2)
	}

	// On normal difficulty, +2 semitone diff is NOT allowed (normal is <= 1). Should get 0.
	scoreNormalOffset2 := CalculateScore(song, 0, replayOffset2, "normal")
	if scoreNormalOffset2 != 0 {
		t.Errorf("Expected score 0 on normal with +2 semitones, got %d", scoreNormalOffset2)
	}

	// Let's create an offset replay with +1 semitones on all notes
	replayOffset1 := []SungNote{
		{Time: 0, Note: 61}, // 60 + 1
		{Time: 1, Note: 61},
		{Time: 2, Note: 61},
		{Time: 3, Note: 61},

		{Time: 4, Note: 63}, // 62 + 1
		{Time: 5, Note: 63},
		{Time: 6, Note: 63},
		{Time: 7, Note: 63},

		{Time: 8, Note: 65}, // 64 + 1
		{Time: 9, Note: 65},
		{Time: 10, Note: 65},
		{Time: 11, Note: 65},
	}

	// On normal difficulty, +1 semitone diff is allowed. Should get 10000.
	scoreNormalOffset1 := CalculateScore(song, 0, replayOffset1, "normal")
	if scoreNormalOffset1 != 10000 {
		t.Errorf("Expected score 10000 on normal with +1 semitone, got %d", scoreNormalOffset1)
	}

	// On hard difficulty, +1 semitone diff is NOT allowed (must be exact). Should get 0.
	scoreHardOffset1 := CalculateScore(song, 0, replayOffset1, "hard")
	if scoreHardOffset1 != 0 {
		t.Errorf("Expected score 0 on hard with +1 semitone, got %d", scoreHardOffset1)
	}
}
