import React, { useMemo, useState } from "react";

const TEAM_SIZE = 5;
const MAX_TEAMS_PER_ROW = 6;

function makeUniqueName(name, existing) {
  const base = name.trim();
  let finalName = base;
  let i = 1;
  while (existing.includes(finalName)) {
    finalName = `${base}${i}`;
    i += 1;
  }
  return finalName;
}

function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function Player({ player, onDragStart, children, expanded }) {
  return (
    <div className="player-wrap">
      <div className={`player ${player.captain ? "captain" : ""}`} draggable onDragStart={onDragStart}>
        <span>{player.captain ? `👑 ${player.name}` : player.name}</span>
        {children}
      </div>

      {expanded}
    </div>
  );
}

function Panel({ title, icon, children, onDrop, extraClass = "" }) {
  return (
    <div className={`panel ${extraClass}`}>
      <div className="panel-title"><span>{icon}</span>{title}</div>
      <div className="panel-box" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        {children}
      </div>
    </div>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <div className="empty-title">{title}</div>
      <div className="empty-text">{text}</div>
    </div>
  );
}

export default function App() {
  const [players, setPlayers] = useState([]);
  const [pool, setPool] = useState([]);
  const [subs, setSubs] = useState([]);
  const [teams, setTeams] = useState([]);
  const [input, setInput] = useState("");
  const [bulkInput, setBulkInput] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [dragged, setDragged] = useState(null);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");

  const allNames = useMemo(() => [
    ...pool.map((p) => p.name),
    ...subs.map((p) => p.name),
    ...teams.flatMap((team) => team.players.map((p) => p.name)),
  ], [pool, subs, teams]);

  const filteredPool = pool.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  function syncTeams(nextPlayers) {
    const needed = Math.floor(nextPlayers.length / TEAM_SIZE);
    setTeams((oldTeams) => {
      const nextTeams = [...oldTeams];
      while (nextTeams.length < needed) {
        nextTeams.push({ name: `Team ${nextTeams.length + 1}`, players: [] });
      }
      while (nextTeams.length > needed) {
        const removed = nextTeams.pop();
        if (removed?.players?.length) {
          setSubs((oldSubs) => [...oldSubs, ...removed.players.map((p) => ({ name: p.name, captain: false }))]);
        }
      }
      return nextTeams;
    });
  }

  function addPlayer() {
    const name = input.trim();
    if (!name) return;
    const unique = makeUniqueName(name, players);
    const nextPlayers = [...players, unique];
    setPlayers(nextPlayers);
    setPool((old) => [...old, { name: unique, captain: false }]);
    setInput("");
    syncTeams(nextPlayers);
  }

  function bulkAdd() {
    const names = bulkInput
      .split(String.fromCharCode(10))
      .map((line) => line.trim())
      .filter(Boolean);
    if (!names.length) return;
    let nextPlayers = [...players];
    const added = [];
    names.forEach((name) => {
      const unique = makeUniqueName(name, nextPlayers);
      nextPlayers.push(unique);
      added.push({ name: unique, captain: false });
    });
    setPlayers(nextPlayers);
    setPool((old) => [...old, ...added]);
    setBulkInput("");
    setShowBulk(false);
    syncTeams(nextPlayers);
  }

  function removeEverywhere(name) {
    return {
      pool: pool.filter((p) => p.name !== name),
      subs: subs.filter((p) => p.name !== name),
      teams: teams.map((team) => ({ ...team, players: team.players.filter((p) => p.name !== name) })),
    };
  }

  function movePlayer(name, targetType, targetIndex = null, asCaptain = false) {
    if (!name || !allNames.includes(name)) return;
    const removed = removeEverywhere(name);
    let nextPool = removed.pool;
    let nextSubs = removed.subs;
    let nextTeams = removed.teams;

    if (targetType === "pool") nextPool.push({ name, captain: false });
    if (targetType === "subs") nextSubs.push({ name, captain: false });

    if (targetType === "team") {
      const team = nextTeams[targetIndex];
      if (!team) return;
      if (!asCaptain && team.players.length >= TEAM_SIZE) return;

      nextTeams = nextTeams.map((t, index) => {
        if (index !== targetIndex) return t;
        let teamPlayers = [...t.players];
        if (asCaptain) {
          const oldCaptain = t.players.find((p) => p.captain);
          if (oldCaptain) nextPool.push({ name: oldCaptain.name, captain: false });
          teamPlayers = teamPlayers.filter((p) => p.name !== oldCaptain?.name);
          return { ...t, players: [{ name, captain: true }, ...teamPlayers].slice(0, TEAM_SIZE) };
        }
        return { ...t, players: [...teamPlayers, { name, captain: false }] };
      });
    }

    setPool(nextPool);
    setSubs(nextSubs);
    setTeams(nextTeams);
    setSelected(null);
  }

  function randomCaptains() {
    if (!teams.length || pool.length < teams.length) return;
    const chosen = shuffleArray(pool.map((p) => p.name)).slice(0, teams.length);
    let nextPool = [...pool];
    const nextTeams = teams.map((team) => ({ ...team, players: team.players.filter((p) => !p.captain).map((p) => ({ ...p, captain: false })) }));
    chosen.forEach((name, index) => {
      nextPool = nextPool.filter((p) => p.name !== name);
      nextTeams[index].players = [{ name, captain: true }, ...nextTeams[index].players].slice(0, TEAM_SIZE);
    });
    setPool(nextPool);
    setTeams(nextTeams);
  }

  function randomTeams() {
    const shuffled = shuffleArray(players);
    const needed = Math.floor(shuffled.length / TEAM_SIZE);
    const nextTeams = Array.from({ length: needed }, (_, index) => ({
      name: `Team ${index + 1}`,
      players: shuffled.slice(index * TEAM_SIZE, index * TEAM_SIZE + TEAM_SIZE).map((name) => ({ name, captain: false })),
    }));
    setTeams(nextTeams);
    setPool([]);
    setSubs(shuffled.slice(needed * TEAM_SIZE).map((name) => ({ name, captain: false })));
    setSelected(null);
  }

  function copyTeams() {
    const lines = [];
    teams.forEach((team) => {
      lines.push(`${team.name}:`);
      team.players.forEach((p) => lines.push(`- ${p.captain ? "Captain: " : ""}${p.name}`));
      lines.push("");
    });
    if (subs.length) {
      lines.push("Subs:");
      subs.forEach((p) => lines.push(`- ${p.name}`));
    }
    navigator.clipboard.writeText(lines.join("\n"));
  }

  function reset() {
    setPlayers([]);
    setPool([]);
    setSubs([]);
    setTeams([]);
    setInput("");
    setBulkInput("");
    setSelected(null);
    setSearch("");
  }

  function playerButtons(player, location) {
    const isSelected = selected?.name === player.name;

    return {
      button: (
        <button
          className={`dropdown-toggle ${isSelected ? "open" : ""}`}
          onClick={() => setSelected(isSelected ? null : player)}
        >
          <span className="arrow">⌄</span>
        </button>
      ),

      menu: isSelected ? (
        <div className="actions-menu">
          {teams.map((team, index) => (
            <React.Fragment key={`${player.name}-${team.name}`}>
              <button onClick={() => movePlayer(player.name, "team", index)}>
                Move to {team.name}
              </button>
              <button onClick={() => movePlayer(player.name, "team", index, true)}>
                Set Captain {index + 1}
              </button>
            </React.Fragment>
          ))}

          {location !== "pool" && (
            <button onClick={() => movePlayer(player.name, "pool")}>
              Move to Pool
            </button>
          )}

          {location !== "subs" && (
            <button onClick={() => movePlayer(player.name, "subs")}>
              Move to Subs
            </button>
          )}
        </div>
      ) : null,
    };
  }

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        html, body, #root {
          min-height: 100%;
          width: 100%;
          max-width: none;
          margin: 0;
          padding: 0;
        }

        body {
          margin: 0;
          background: #0b0b0f;
          color: white;
          font-family: Arial, Helvetica, sans-serif;
          display: block;
          place-items: unset;
        }

        #root {
          width: 100vw;
          max-width: none;
          text-align: left;
        }

        .app {
          min-height: 100vh;
          width: 100vw;
          padding: 8px;
          background: radial-gradient(circle at top, #161625 0%, #09090d 48%, #060609 100%);
          overflow-x: auto;
        }

        .shell {
          min-height: calc(100vh - 16px);
          width: 100%;
          min-width: 1450px;
          margin: 0;
          border: 1px solid #343445;
          border-radius: 8px;
          padding: 18px;
          background: rgba(7, 7, 12, 0.78);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,.02);
        }
        .top { display: flex; flex-direction: column; align-items: center; position: relative; margin-bottom: 14px; }
        .logo-wrap { width: 74px; height: 64px; margin-bottom: 5px; display: flex; align-items: center; justify-content: center; }
        .logo { max-width: 74px; max-height: 64px; object-fit: contain; }
        .fallback-logo { font-size: 42px; color: #c084fc; text-shadow: 0 0 18px rgba(168,85,247,.55); }
        h1 { margin: 0; font-size: 34px; line-height: 1.05; letter-spacing: -1px; text-shadow: 0 0 16px rgba(168,85,247,.18); }
        .subtitle { margin-top: 5px; font-size: 18px; color: #c7d2fe; }
        .count { position: absolute; right: 4px; top: 12px; color: #c084fc; font-size: 18px; font-weight: 800; }
        .top-buttons { display: flex; justify-content: center; gap: 9px; margin-top: 14px; flex-wrap: wrap; }
        button { border: 1px solid rgba(168,85,247,.65); background: rgba(18, 15, 28, .95); color: white; padding: 11px 18px; border-radius: 5px; cursor: pointer; font-size: 15px; box-shadow: 0 0 0 1px rgba(255,255,255,.02), inset 0 0 18px rgba(168,85,247,.08); }
        button:hover { background: #3b1367; border-color: #c084fc; }
        .layout {
          display: grid;
          grid-template-columns: 360px minmax(650px, 1fr) 360px;
          gap: 12px;
          align-items: stretch;
          min-height: 560px;
          width: 100%;
        }
        .panel {
          border: 1px solid #9b22ff;
          border-radius: 7px;
          padding: 16px;
          background: linear-gradient(145deg, rgba(17,17,25,.98), rgba(9,9,14,.98));
          box-shadow: 0 0 22px rgba(138,43,226,.15);
          min-height: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .panel-title { color: #d06cff; font-size: 20px; font-weight: 900; margin-bottom: 12px; text-transform: uppercase; display: flex; align-items: center; gap: 10px; }
        .panel-box { flex: 1; min-height: 0; border: 1px solid #333748; border-radius: 4px; padding: 12px; background: linear-gradient(150deg, rgba(24,24,35,.65), rgba(8,8,13,.78)); overflow-y: auto; }
        .team-panel .panel-box { border: none; background: transparent; padding: 0; overflow: auto; }
        .search-wrap { margin-bottom: 12px; position: relative; }
        .search-wrap input { width: 100%; padding-left: 42px; }
        .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: #aeb7d1; font-size: 19px; }
        input, textarea { background: rgba(10,10,15,.95); border: 1px solid rgba(168,85,247,.55); border-radius: 5px; color: white; outline: none; padding: 12px; font-size: 15px; }
        input:focus, textarea:focus { border-color: #c084fc; box-shadow: 0 0 14px rgba(168,85,247,.2); }
        .scroll-list { height: calc(100% - 58px); overflow-y: auto; padding-right: 4px; }
        .sub-list { height: 100%; overflow-y: auto; padding-right: 4px; }
        .teams-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
          gap: 12px;
          width: 100%;
          align-content: start;
        }
        .team-card {
          border: 1px solid #5f1d93;
          border-radius: 6px;
          background: rgba(6,6,10,.74);
          min-height: 230px;
          padding: 10px;
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .team-title { font-size: 15px; font-weight: 900; color: white; margin-bottom: 8px; text-transform: uppercase; }
        .team-inner { flex: 1; border: 1px solid rgba(255,255,255,.06); background: rgba(0,0,0,.25); padding: 7px; overflow-y: auto; }
        .team-count { color: #8c8c9e; font-size: 12px; margin-top: 6px; text-align: right; }
        .player-wrap { position: relative; margin-bottom: 6px; }
        .player { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: #15151c; border: 1px solid #303045; border-radius: 5px; padding: 9px 8px 9px 10px; cursor: grab; color: white; font-size: 14px; min-height: 44px; }
        .player span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .player:hover { border-color: #9b22ff; background: #1d172a; }
        .player.captain { background: linear-gradient(90deg, #6a0dad, #8a2be2); border-color: #d8b4fe; box-shadow: 0 0 14px rgba(168,85,247,.35); }
        .dropdown-toggle {
          width: 26px;
          height: 26px;
          min-width: 26px;
          padding: 0;
          margin: 0;
          background: transparent;
          border: none;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all .15s ease;
          box-shadow: none;
        }

        .dropdown-toggle:hover {
          background: #242430;
          border-color: #9b22ff;
        }

        .dropdown-toggle .arrow {
          font-size: 16px;
          line-height: 1;
          transition: transform .15s ease;
        }

        .dropdown-toggle.open .arrow {
          transform: rotate(180deg);
        }
        .actions-menu { display: grid; gap: 4px; margin: 6px 0 8px 0; padding: 7px; border: 1px solid #6a0dad; background: #08080c; border-radius: 5px; }
        .actions-menu button { font-size: 12px; padding: 6px; background: #171720; border-color: #44445a; text-align: left; }
        .empty-state { height: 100%; min-height: 230px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #c7d2fe; text-align: center; padding: 20px; }
        .empty-icon { font-size: 48px; opacity: .32; margin-bottom: 10px; }
        .empty-title { font-size: 21px; font-weight: 700; margin-bottom: 12px; color: #e5e7ff; }
        .empty-text { font-size: 17px; line-height: 1.4; color: #c7d2fe; max-width: 250px; }
        .bottom-add { display: grid; grid-template-columns: minmax(280px, 505px) 132px; gap: 9px; margin-top: 14px; }
        .bottom-add button { background: linear-gradient(180deg, #7e16d8, #5d0aa0); font-size: 18px; }
        .bulk-modal { position: fixed; inset: 0; background: rgba(0,0,0,.72); display: flex; align-items: center; justify-content: center; z-index: 10; }
        .bulk-box { width: 520px; max-width: calc(100vw - 30px); background: #0b0b0f; border: 2px solid #8a2be2; border-radius: 7px; padding: 18px; box-shadow: 0 0 40px rgba(138,43,226,.35); }
        .bulk-box h2 { margin-top: 0; }
        .bulk-box textarea { width: 100%; height: 260px; resize: vertical; margin-bottom: 10px; }
        .bulk-actions { display: flex; justify-content: flex-end; gap: 8px; }
        ::-webkit-scrollbar { width: 10px; }
        ::-webkit-scrollbar-track { background: #111118; }
        ::-webkit-scrollbar-thumb { background: #2e2e3b; border-radius: 8px; }
        ::-webkit-scrollbar-thumb:hover { background: #6a0dad; }
        @media (max-width: 1600px) {
          .shell {
            min-width: 1300px;
          }

          .layout {
            grid-template-columns: 320px minmax(620px, 1fr) 320px;
          }
        }

        @media (max-width: 1250px) { .layout { grid-template-columns: 1fr; height: auto; } .panel { min-height: 420px; } .teams-grid { grid-template-columns: repeat(3, 1fr); } .count { position: static; margin-top: 8px; } }
        @media (max-width: 760px) { .shell { padding: 12px; } h1 { font-size: 28px; } .teams-grid { grid-template-columns: 1fr; } .bottom-add { grid-template-columns: 1fr; } }
      `}</style>

      <div className="app">
        <div className="shell">
          <div className="top">
            <div className="logo-wrap">
              <img className="logo" src="/logo.png" alt="Logo" onError={(e) => { e.currentTarget.outerHTML = '<div class="fallback-logo">♛</div>'; }} />
            </div>
            <h1>Arktes Armada</h1>
            <div className="subtitle">5v5 Draft Team Picker</div>
            <div className="count">Total Players: {players.length}</div>
            <div className="top-buttons">
              <button onClick={addPlayer}>＋ Add Player</button>
              <button onClick={() => setShowBulk(true)}>▣ Bulk Add</button>
              <button onClick={randomCaptains}>♛ Random Captains</button>
              <button onClick={randomTeams}>⤨ Random Teams</button>
              <button onClick={copyTeams}>⧉ Copy Teams</button>
              <button onClick={reset}>↻ Reset</button>
            </div>
          </div>

          <div className="layout">
            <Panel title="Player Pool" icon="♙" onDrop={(e) => { e.preventDefault(); if (dragged) movePlayer(dragged.name, "pool"); }}>
              <div className="search-wrap">
                <span className="search-icon">⌕</span>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search players..." />
              </div>
              <div className="scroll-list">
                {pool.length === 0 && <EmptyState icon="♙" title="No players in pool." text="Add players to get started!" />}
                {pool.length > 0 && filteredPool.length === 0 && <EmptyState icon="⌕" title="No results." text="No players match the search." />}
                {filteredPool.map((player) => {
                  const actions = playerButtons(player, "pool");
                  return (
                    <Player
                      key={player.name}
                      player={player}
                      onDragStart={() => setDragged(player)}
                      expanded={actions.menu}
                    >
                      {actions.button}
                    </Player>
                  );
                })}
              </div>
            </Panel>

            <Panel title="Teams" icon="" extraClass="team-panel" onDrop={(e) => e.preventDefault()}>
              {teams.length === 0 ? (
                <EmptyState icon="♙" title="No teams yet." text="Add players and teams will appear here." />
              ) : (
                <div className="teams-grid">
                  {teams.map((team, index) => (
                    <div className="team-card" key={team.name} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (dragged) movePlayer(dragged.name, "team", index); }}>
                      <div className="team-title">{team.name}</div>
                      <div className="team-inner">
                        {team.players.length === 0 && <div className="empty-text">Drop players here.</div>}
                        {team.players.map((player) => {
                          const actions = playerButtons(player, "team");
                          return (
                            <Player
                              key={player.name}
                              player={player}
                              onDragStart={() => setDragged(player)}
                              expanded={actions.menu}
                            >
                              {actions.button}
                            </Player>
                          );
                        })}
                      </div>
                      <div className="team-count">{team.players.length}/{TEAM_SIZE}</div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Subs" icon="♙" onDrop={(e) => { e.preventDefault(); if (dragged) movePlayer(dragged.name, "subs"); }}>
              <div className="sub-list">
                {subs.length === 0 && <EmptyState icon="♙" title="No subs yet." text="Subs will appear here." />}
                {subs.map((player) => {
                  const actions = playerButtons(player, "subs");
                  return (
                    <Player
                      key={player.name}
                      player={player}
                      onDragStart={() => setDragged(player)}
                      expanded={actions.menu}
                    >
                      {actions.button}
                    </Player>
                  );
                })}
              </div>
            </Panel>
          </div>

          <div className="bottom-add">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addPlayer()} placeholder="Add single player..." />
            <button onClick={addPlayer}>Add Player</button>
          </div>
        </div>

        {showBulk && (
          <div className="bulk-modal">
            <div className="bulk-box">
              <h2>Bulk Add Players</h2>
              <p>Paste one player name per line.</p>
              <textarea value={bulkInput} onChange={(e) => setBulkInput(e.target.value)} placeholder={`Example:
alex
firas
jacob
alex`} />
              <p>
                Players to add: {bulkInput.split(String.fromCharCode(10)).filter((line) => line.trim()).length}
              </p>
              <div className="bulk-actions">
                <button onClick={() => setShowBulk(false)}>Cancel</button>
                <button onClick={bulkAdd}>Add Players</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
