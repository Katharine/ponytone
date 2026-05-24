import React from 'react';
import type { PlayerState } from '../CanvasRenderer';

interface ScoreEntry {
  nick: string;
  score: number;
  difficulty?: string;
}

interface PartyResultsProps {
  playersState: PlayerState[];
  scoreList: ScoreEntry[];
  onReturnToLobby: () => void;
}

export const PartyResults: React.FC<PartyResultsProps> = ({
  playersState,
  scoreList,
  onReturnToLobby,
}) => {
  return (
    <div className="glass-panel results-screen animate-fade-in">
      <h2>Singing Battle Results!</h2>
      <div className="results-podium">
        {playersState.slice().sort((a, b) => b.score - a.score).map((player, idx) => (
          <div key={player.nick} className="podium-card animate-slide-up" style={{ animationDelay: `${idx * 0.2}s` }}>
            <span className="rank">#{idx + 1}</span>
            <span className="name" style={{ color: player.colour }}>{player.nick}</span>
            <span className="score">{player.score.toLocaleString()} pts</span>
          </div>
        ))}
      </div>

      <div className="song-leaderboard-results">
        <h3>Top Leaderboard</h3>
        <table className="styled-table compact">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Singer</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {scoreList.map((score, idx) => (
              <tr key={idx}>
                <td>#{idx + 1}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{score.nick}</span>
                    {score.difficulty && (
                      <span style={{
                        fontSize: '9px',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontWeight: 'bold',
                        textTransform: 'uppercase',
                        color: score.difficulty === 'easy' ? '#4ade80' : score.difficulty === 'hard' ? '#f87171' : '#fbbf24',
                        background: score.difficulty === 'easy' ? 'rgba(74,222,128,0.15)' : score.difficulty === 'hard' ? 'rgba(248,113,113,0.15)' : 'rgba(251,191,36,0.15)',
                        border: score.difficulty === 'easy' ? '1px solid rgba(74,222,128,0.25)' : score.difficulty === 'hard' ? '1px solid rgba(248,113,113,0.25)' : '1px solid rgba(251,191,36,0.25)',
                      }}>
                        {score.difficulty}
                      </span>
                    )}
                  </div>
                </td>
                <td>{score.score.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        onClick={onReturnToLobby}
        className="btn btn-primary animate-hover"
      >
        Return to Lobby
      </button>
    </div>
  );
};
