package main

import (
	"encoding/json"
	"fmt"
	"os"
	"ponytone/pkg/scoring"
)

type Input struct {
	NotesTxt   string              `json:"notes_txt"`
	Part       int                 `json:"part"`
	ReplayLog  []scoring.SungNote `json:"replay_log"`
	Difficulty string              `json:"difficulty"`
}

func main() {
	var input Input
	if err := json.NewDecoder(os.Stdin).Decode(&input); err != nil {
		fmt.Fprintf(os.Stderr, "Error decoding input: %v\n", err)
		os.Exit(1)
	}

	song, err := scoring.ParseSongNotes(input.NotesTxt)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error parsing song notes: %v\n", err)
		os.Exit(1)
	}

	score := scoring.CalculateScore(song, input.Part, input.ReplayLog, input.Difficulty)
	fmt.Printf("%d\n", score)
}
