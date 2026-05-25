import React, { useState, useEffect, useMemo } from 'react';
import { SONG_ASSETS_BASE_URL } from '../config';
import { Award, ArrowLeft, Search, Music, Trophy } from 'lucide-react';
import type { SongItem } from '../types';
import { groupSongs, getRootTitle } from '../utils/songGrouping';

interface HighScore {
  id: number;
  song_id: number;
  nick: string;
  score: number;
  difficulty?: string;
  created_at: string;
  song_title?: string;
  song_artist?: string;
}

interface LeaderboardProps {
  onBack: () => void;
  currentPath?: string;
  navigate?: (path: string) => void;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({ onBack, currentPath, navigate }) => {
  const [globalScores, setGlobalScores] = useState<HighScore[]>([]);
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [selectedSong, setSelectedSong] = useState<number | null>(null);
  const [songScores, setSongScores] = useState<HighScore[]>([]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [loadingSong, setLoadingSong] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Grouped songs selector
  const groupedSongs = useMemo(() => groupSongs(songs), [songs]);

  // Filter grouped songs
  const filteredGroupedSongs = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return groupedSongs;

    return groupedSongs.filter((group) => {
      if (group.title.toLowerCase().includes(query) || group.artist.toLowerCase().includes(query)) {
        return true;
      }
      if (group.isGroup) {
        return group.variants.some((v) =>
          v.fullTitle.toLowerCase().includes(query) ||
          v.variantLabel.toLowerCase().includes(query)
        );
      }
      return false;
    });
  }, [groupedSongs, searchQuery]);

  // Auto-expand group containing the currently selected song (from URL query parameter/path)
  useEffect(() => {
    if (!selectedSong || songs.length === 0) return;
    const selectedSongItem = songs.find((s) => s.id === selectedSong);
    if (selectedSongItem) {
      const root = getRootTitle(selectedSongItem.title);
      const groupKey = `${root.toLowerCase()}|||${selectedSongItem.artist.toLowerCase()}`;
      setExpandedGroups((prev) => ({ ...prev, [groupKey]: true }));
    }
  }, [selectedSong, songs]);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  // Fetch Songs on Mount
  useEffect(() => {
    fetch('/api/tracklist')
      .then((res) => res.json())
      .then((data) => {
        setSongs(data);
      })
      .catch((err) => {
        console.error(err);
      });
  }, []);

  // Parse song ID from path: /leaderboard/song/:id
  useEffect(() => {
    if (currentPath && currentPath.startsWith('/leaderboard/song/')) {
      const match = currentPath.match(/\/leaderboard\/song\/(\d+)/);
      if (match) {
        setSelectedSong(parseInt(match[1], 10));
      } else {
        setSelectedSong(null);
      }
    } else {
      setSelectedSong(null);
    }
  }, [currentPath]);

  // Fetch Global Scores when difficulty changes
  useEffect(() => {
    setLoadingGlobal(true);
    const query = selectedDifficulty !== 'all' ? `?difficulty=${selectedDifficulty}` : '';
    fetch(`/api/leaderboard${query}`)
      .then((res) => res.json())
      .then((data) => {
        setGlobalScores(data);
        setLoadingGlobal(false);
      })
      .catch((err) => {
        console.error(err);
        setLoadingGlobal(false);
      });
  }, [selectedDifficulty]);

  // Fetch individual song scores when selectedSong or difficulty changes
  useEffect(() => {
    if (selectedSong === null) {
      setSongScores([]);
      return;
    }

    setLoadingSong(true);
    const query = selectedDifficulty !== 'all' ? `?difficulty=${selectedDifficulty}` : '';
    fetch(`/api/songs/${selectedSong}/highscores${query}`)
      .then((res) => res.json())
      .then((data) => {
        setSongScores(data);
        setLoadingSong(false);
      })
      .catch((err) => {
        console.error(err);
        setLoadingSong(false);
      });
  }, [selectedSong, selectedDifficulty]);

  const currentSong = songs.find((s) => s.id === selectedSong);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleSelectSong = (songId: number) => {
    if (navigate) {
      navigate(`/leaderboard/song/${songId}`);
    } else {
      setSelectedSong(songId);
    }
  };

  const handleClearSelection = () => {
    if (navigate) {
      navigate('/leaderboard');
    } else {
      setSelectedSong(null);
    }
  };

  return (
    <div className="leaderboard-container">
      {/* Header */}
      <header className="leaderboard-header">
        <button onClick={onBack} className="btn-back animate-hover">
          <ArrowLeft size={18} /> Back to Lobby
        </button>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '16px' }}>
          <Trophy className="glow-icon" size={32} style={{ color: '#fbbf24' }} />
          <h1>Hall of Fame</h1>
        </div>
      </header>

      {/* Main Section layout */}
      <div className="leaderboard-main-grid">
        {/* Left Side: Score Display Pane */}
        <section className="glass-panel global-leaders">
          {/* Difficulty selector tabs */}
          <div className="difficulty-tabs">
            {['all', 'easy', 'normal', 'hard'].map((diff) => (
              <button
                key={diff}
                onClick={() => setSelectedDifficulty(diff)}
                className={`difficulty-tab ${selectedDifficulty === diff ? 'active' : ''}`}
              >
                {diff.toUpperCase()}
              </button>
            ))}
          </div>

          {selectedSong === null ? (
            // Display Global Leaderboard
            <>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={20} style={{ color: '#fbbf24' }} /> Global Top Scores
              </h2>
              {loadingGlobal ? (
                <div className="spinner-container">
                  <div className="spinner" />
                  <p>Loading records...</p>
                </div>
              ) : globalScores.length === 0 ? (
                <p className="no-scores">No scores registered yet for this difficulty. Start singing to set one!</p>
              ) : (
                <div className="table-wrapper">
                  <table className="styled-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Singer</th>
                        <th>Song</th>
                        <th>Score</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {globalScores.map((score, index) => (
                        <tr key={score.id} className="score-row">
                          <td className="rank-cell">
                            {index === 0 ? '🏆' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                          </td>
                          <td className="singer-name">
                            <div>{score.nick}</div>
                            {selectedDifficulty === 'all' && (
                              <div style={{ marginTop: '4px' }}>
                                <span className={`badge-difficulty ${score.difficulty}`}>
                                  {score.difficulty}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="song-details">
                            <div className="title">{score.song_title || 'Unknown'}</div>
                            <div className="artist">{score.song_artist || 'Unknown'}</div>
                          </td>
                          <td className="score-value">{score.score.toLocaleString()}</td>
                          <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                            {formatDate(score.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            // Display Song specific leaderboard
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  <Music size={20} style={{ color: '#c084fc' }} /> Top Scores
                </h2>
                <button onClick={handleClearSelection} className="btn btn-secondary animate-hover" style={{ padding: '6px 12px', fontSize: '12px' }}>
                  Back to Global
                </button>
              </div>

              {currentSong && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
                  <img
                    src={`${SONG_ASSETS_BASE_URL}/${currentSong.id}/${currentSong.cover || 'cover.png'}`}
                    alt=""
                    onError={(e) => {
                      const img = e.target as HTMLImageElement;
                      img.onerror = null;
                      img.src = '/favicon.svg';
                    }}
                    className="song-thumbnail"
                    style={{ width: '64px', height: '64px', borderRadius: '8px' }}
                  />
                  <div>
                    <h3 style={{ margin: '0 0 4px 0', fontSize: '18px' }}>{currentSong.title}</h3>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>{currentSong.artist}</p>
                  </div>
                </div>
              )}

              {loadingSong ? (
                <div className="spinner-container">
                  <div className="spinner" />
                  <p>Retrieving high scores...</p>
                </div>
              ) : (
                <div className="song-scores-list">
                  {songScores.length === 0 ? (
                    <p className="no-scores">No scores recorded for this song on this difficulty yet.</p>
                  ) : (
                    <table className="styled-table compact">
                      <thead>
                        <tr>
                           <th>Rank</th>
                           <th>Singer</th>
                           <th>Score</th>
                           <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {songScores.map((score, index) => (
                          <tr key={score.id}>
                            <td>#{index + 1}</td>
                            <td className="singer-name">
                              <div>{score.nick}</div>
                              {selectedDifficulty === 'all' && (
                                <div style={{ marginTop: '4px' }}>
                                  <span className={`badge-difficulty ${score.difficulty}`}>
                                    {score.difficulty}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="score-value">{score.score.toLocaleString()}</td>
                             <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                              {formatDate(score.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* Right Side: Song Specific Leaderboard Selector */}
        <section className="glass-panel song-search-leaderboard">
          <h2>
            <Music size={20} style={{ color: '#c084fc' }} /> Scores by Song
          </h2>

          <div className="search-bar">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="Search songs or artists..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="styled-input"
            />
          </div>

          <div className="song-selector-list">
            {filteredGroupedSongs.map((group) => {
              const root = getRootTitle(group.baseTitle);
              const groupKey = `${root.toLowerCase()}|||${group.artist.toLowerCase()}`;
              
              // Expand if explicitly expanded, OR if searching and one of the variants in this group matches
              const isSearchMatch = searchQuery.trim() && group.isGroup && group.variants.some(v => 
                v.variantLabel.toLowerCase().includes(searchQuery.toLowerCase().trim()) || 
                v.fullTitle.toLowerCase().includes(searchQuery.toLowerCase().trim())
              );
              const isExpanded = !!(expandedGroups[groupKey] || isSearchMatch);

              if (!group.isGroup) {
                return (
                  <button
                    key={group.id}
                    onClick={() => handleSelectSong(group.id)}
                    className={`song-select-btn ${selectedSong === group.id ? 'active' : ''}`}
                  >
                    <img
                      src={`${SONG_ASSETS_BASE_URL}/${group.id}/${group.cover || 'cover.png'}`}
                      alt=""
                      onError={(e) => {
                        const img = e.target as HTMLImageElement;
                        img.onerror = null;
                        img.src = '/favicon.svg';
                      }}
                      className="song-thumbnail"
                    />
                    <div className="song-info">
                      <div className="title">{group.title}</div>
                      <div className="artist">{group.artist}</div>
                    </div>
                  </button>
                );
              }

              const isGroupActive = group.variants.some(v => v.id === selectedSong);

              return (
                <div key={groupKey} className="song-group-container">
                  <button
                    onClick={() => toggleGroup(groupKey)}
                    className={`song-select-btn group-header-btn ${isGroupActive ? 'active-group' : ''}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                      <img
                        src={`${SONG_ASSETS_BASE_URL}/${group.variants[0].id}/${group.variants[0].cover || 'cover.png'}`}
                        alt=""
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          img.onerror = null;
                          img.src = '/favicon.svg';
                        }}
                        className="song-thumbnail"
                      />
                      <div className="song-info" style={{ flex: 1 }}>
                        <div className="title">{group.title}</div>
                        <div className="artist">{group.artist}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="versions-badge">
                        {group.variants.length} versions
                      </span>
                      <span className={`caret-arrow ${isExpanded ? 'expanded' : ''}`}>
                        ▶
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="song-group-variants">
                      {group.variants.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => handleSelectSong(v.id)}
                          className={`song-select-btn sub-variant-btn ${selectedSong === v.id ? 'active' : ''}`}
                        >
                          <Music size={12} className="sub-variant-icon" />
                          <span className="variant-label">{v.variantLabel}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </section>
      </div>
    </div>
  );
};
