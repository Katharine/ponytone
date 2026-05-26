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
    <div className="results-container animate-fade-in">
      <div className="glass-panel results-pane battle-results-pane">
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
      </div>

      <div className="glass-panel results-pane leaderboard-results-pane">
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
                      <span className={`badge-difficulty ${score.difficulty}`}>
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
        className="btn btn-primary btn-results-return animate-hover"
      >
        Return to Lobby
      </button>
    </div>
  );
};
