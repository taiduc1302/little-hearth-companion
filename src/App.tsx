import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { advance, canStory, currentNudge, level, type Story } from "./domain";
import { Workshop, Postcard, Workbench } from "./Workshop";
import { Scene } from "./Scene";
import type { GameStore } from "./store";
import { parseSaveJson } from "./persistence";
import { asGameError, GameError } from "./errors";
import { useLanguage } from "./i18n";
import { LanguagePicker } from "./LanguagePicker";

export function App({ store }: { store: GameStore }) {
  const {
    game,
    busy,
    error,
    recovery,
    message,
    effect,
    effectId,
    story,
    dispatch,
    load,
    recover,
  } = useStore(store);
  const { lang, t, say, date } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t("app.title");
  }, [lang]);
  const [tab, setTab] = useState<"home" | "corner" | "album" | "workshop">(
    "home",
  );
  const [name, setName] = useState("");
  const [clock, setClock] = useState(Date.now());
  const [settings, setSettings] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (game) setName(game.name);
  }, [game?.name]);
  useEffect(() => {
    const refresh = () => setClock(Date.now());
    const interval = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (settings) dialog.current?.showModal();
    else dialog.current?.close();
  }, [settings]);
  const importSave = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 1_000_000)
        throw new GameError({ key: "error.fileTooLarge" });
      const text = await file.text();
      parseSaveJson(text);
      const snapshot = await store.getState().getImportSnapshot();
      if (window.confirm(t("settings.confirmImport"))) {
        await store.getState().importSave(text, snapshot);
      }
    } catch (cause) {
      store
        .getState()
        .fail(asGameError(cause, { key: "error.fileUnreadable" }));
    }
  };
  if (!game)
    return (
      <main className="loading">
        <span className="brand-mark">✳</span>
        <h1>{t("app.name")}</h1>
        <p>{t(error ? "loading.failed" : "loading.opening")}</p>
        {error && (
          <>
            <p role="alert">{say(error)}</p>
            <button onClick={() => void load()} disabled={busy}>
              {t("loading.retry")}
            </button>
            <button
              onClick={() => importInput.current?.click()}
              disabled={busy}
            >
              {t("loading.import")}
            </button>
            <input
              ref={importInput}
              data-testid="import-save"
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void importSave(file);
              }}
            />
            <LanguagePicker />
          </>
        )}
      </main>
    );
  const shown = advance(game, Math.max(clock, game.lastSeen));
  const disabled = busy || recovery;
  const currentStory = game.corner === "bare" ? undefined : game.corner;
  const ready = currentStory && canStory(game, currentStory);
  const nudge = currentNudge(game, shown.stats.fullness);
  const exportSave = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(game, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "little-hearth-save.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="shell">
      <header className="header">
        <a className="brand" href="#home" onClick={() => setTab("home")}>
          <span className="brand-mark">✳</span>
          <span>
            {t("app.brand")}
            <small>{t("app.tagline")}</small>
          </span>
        </a>
        <div className="header-right">
          <span className="chapter">{t("app.chapter")}</span>
          <button
            className="icon-button"
            aria-label={t("settings.open")}
            onClick={() => setSettings(true)}
          >
            ⚙
          </button>
        </div>
      </header>
      <main id="home">
        <div className="intro">
          <div>
            <p className="eyebrow">{t("intro.eyebrow")}</p>
            <h1>{t("intro.title")}</h1>
            <p>{t("intro.text")}</p>
          </div>
          <div className="wallet">
            <span aria-hidden="true">✦</span>
            <strong data-testid="coins">{game.coins}</strong>
            <span>{t("wallet.unit", { count: game.coins })}</span>
          </div>
        </div>
        {(error || recovery) && (
          <div className="notice" role="alert">
            <p>{error ? say(error) : t("notice.recovery")}</p>
            <button
              disabled={busy}
              onClick={() => void (recovery ? recover() : load())}
            >
              {t(recovery ? "notice.recover" : "notice.reload")}
            </button>
          </div>
        )}
        <div className="game-layout">
          <section className="home-card" aria-label={t("home.region")}>
            <div className="room-title">
              <div>
                <span className="live-dot" />
                <strong>{game.name}</strong>
                <span className="level">
                  {t("home.level", { level: level(game) })}
                </span>
              </div>
              <span className="save-status" role="status">
                {busy
                  ? t("save.busy")
                  : error
                    ? t("save.failed")
                    : recovery
                      ? t("save.backup")
                      : t("save.done")}
              </span>
            </div>
            <div className="room-wrap">
              <Scene
                game={game}
                effect={effect}
                effectId={effectId}
                story={story}
                onPet={() => void dispatch({ type: "pet" })}
              />
              {!game.hasPetted && (
                // Screen readers and keyboards have the button below instead.
                <p className="touch-hint" aria-hidden="true">
                  {t("scene.touch")}
                </p>
              )}
              {game.workshop.artwork && (
                <div className="displayed-art">
                  <Postcard {...game.workshop.artwork} />
                </div>
              )}
              {game.workshop.seat !== "none" && (
                <div className="workspace-props">
                  <Workbench
                    seat={game.workshop.seat}
                    tool={game.workshop.tool}
                  />
                </div>
              )}
              <div className="room-label">
                {t(`corner.${game.corner}.name`)}
                <span>{t("room.day")}</span>
              </div>
            </div>
            <div className="stats">
              {(
                [
                  ["fullness", "◒"],
                  ["energy", "☀"],
                  ["joy", "♡"],
                  ["cleanliness", "✧"],
                ] as const
              ).map(([key, icon]) => (
                <div className="stat" key={key}>
                  <div>
                    <span>
                      {icon} {t(`stat.${key}`)}
                    </span>
                    <strong>{Math.round(shown.stats[key])}</strong>
                  </div>
                  <meter
                    min="0"
                    max="100"
                    value={shown.stats[key]}
                    aria-label={t(`stat.${key}`)}
                  />
                </div>
              ))}
            </div>
            <div className="actions">
              {(
                [
                  ["feed", "◒"],
                  ["pet", "♡"],
                  ["wash", "✧"],
                  ["rest", "☾"],
                ] as const
              ).map(([type, icon]) => (
                <button
                  key={type}
                  disabled={disabled}
                  onClick={() => void dispatch({ type })}
                >
                  <span>{icon}</span>
                  <strong>{t(`care.${type}`)}</strong>
                  <small>{t(`care.${type}.help`)}</small>
                </button>
              ))}
            </div>
            <p className="feedback" aria-live="polite" key={effectId}>
              {say(error ?? message)}
            </p>
          </section>
          <aside className="journal" aria-label={t("tabs.region")}>
            <nav className="tabs" aria-label={t("tabs.nav")}>
              <button
                aria-pressed={tab === "home"}
                onClick={() => setTab("home")}
              >
                {t("tabs.home")}
              </button>
              <button
                aria-pressed={tab === "corner"}
                onClick={() => setTab("corner")}
              >
                {t("tabs.corner")}
              </button>
              <button
                aria-pressed={tab === "album"}
                onClick={() => setTab("album")}
              >
                {t("tabs.album")} <span>{game.memories.length}</span>
              </button>
              <button
                aria-pressed={tab === "workshop"}
                onClick={() => setTab("workshop")}
              >
                {t("tabs.workshop")}
              </button>
            </nav>
            {tab === "workshop" && (
              <>
                <p className="workshop-feedback" role="status">
                  {say(error ?? message)}
                </p>
                <Workshop game={game} disabled={disabled} dispatch={dispatch} />
              </>
            )}
            {tab === "home" && (
              <div className="panel">
                <p className="eyebrow">{t("today.eyebrow")}</p>
                <h2>{t("today.title")}</h2>
                <section className="nudge-card" aria-label={t("nudge.region")}>
                  <div>
                    <p className="eyebrow">{t("nudge.eyebrow")}</p>
                    <h3>{t(`nudge.${nudge.id}.title`)}</h3>
                    <p>{t(`nudge.${nudge.id}.detail`)}</p>
                  </div>
                  <button
                    className="primary"
                    disabled={
                      disabled ||
                      (nudge.type === "feed" && shown.stats.fullness >= 90)
                    }
                    onClick={() => {
                      if (nudge.type === "feed" || nudge.type === "pet") {
                        void dispatch({ type: nudge.type });
                      } else if (nudge.type === "story" && currentStory) {
                        void dispatch({ type: "story", value: currentStory });
                      } else {
                        setTab(
                          nudge.type === "workshop" ? "workshop" : "corner",
                        );
                      }
                    }}
                  >
                    {nudge.type === "feed" || nudge.type === "pet"
                      ? t(`care.${nudge.type}`)
                      : t(`nudge.action.${nudge.type}`)}
                  </button>
                </section>
                <button className="primary" onClick={() => setTab("workshop")}>
                  {t(game.workshop.draft ? "today.draft" : "today.create")}
                </button>
                <p className="muted">{t("today.calm")}</p>
                <ol className="steps">
                  <li className={game.hasFed ? "done" : ""}>
                    <span>{game.hasFed ? "✓" : "1"}</span>
                    <div>
                      <strong>{t("today.step.feed")}</strong>
                      <small>{t("today.step.feed.help")}</small>
                    </div>
                  </li>
                  <li className={game.corner !== "bare" ? "done" : ""}>
                    <span>{game.corner !== "bare" ? "✓" : "2"}</span>
                    <div>
                      <strong>{t("today.step.corner")}</strong>
                      <small>{t("today.step.corner.help")}</small>
                    </div>
                  </li>
                  <li className={game.memories.length > 0 ? "done" : ""}>
                    <span>{game.memories.length > 0 ? "✓" : "3"}</span>
                    <div>
                      <strong>{t("today.step.story")}</strong>
                      <small>{t("today.step.story.help")}</small>
                    </div>
                  </li>
                </ol>
                {!currentStory ? (
                  <button className="primary" onClick={() => setTab("corner")}>
                    {t("today.arrange")} <span>→</span>
                  </button>
                ) : (
                  <>
                    <div className="story-card">
                      <span className="story-symbol">
                        {currentStory === "reading" ? "▤" : "❋"}
                      </span>
                      <h3>{t(`story.${currentStory}.title`)}</h3>
                      <p>
                        {t(
                          ready
                            ? `corner.${currentStory}.description`
                            : `story.${currentStory}.hint`,
                        )}
                      </p>
                    </div>
                    <button
                      className="primary"
                      disabled={disabled || !ready}
                      onClick={() =>
                        void dispatch({ type: "story", value: currentStory })
                      }
                    >
                      {game.memories.some((m) => m.id === currentStory)
                        ? t("story.again")
                        : t(`story.${currentStory}.action`)}
                    </button>
                  </>
                )}
                {story && (
                  <div className="story-result" aria-live="polite">
                    <p className="eyebrow">{t("story.result")}</p>
                    <h3>{t(`story.${story}.title`)}</h3>
                    <p>{t(`story.${story}.text`)}</p>
                    <button
                      className="text-button"
                      onClick={() => setTab("album")}
                    >
                      {t("story.openAlbum")}
                    </button>
                  </div>
                )}
                <div className="habit">
                  <p className="eyebrow">{t("habit.eyebrow")}</p>
                  {(["reading", "meadow"] as Story[]).map((id) => (
                    <div key={id}>
                      <span>
                        {t(
                          game.habits[id].length >= 3
                            ? `story.${id}.habit`
                            : `story.${id}.interest`,
                        )}
                      </span>
                      <small>
                        {t("habit.days", { count: game.habits[id].length })}
                      </small>
                    </div>
                  ))}
                  <p>{t("habit.note")}</p>
                </div>
              </div>
            )}
            {tab === "corner" && (
              <div className="panel">
                <p className="eyebrow">{t("corners.eyebrow")}</p>
                <h2>{t("corners.title")}</h2>
                <p className="muted">{t("corners.note")}</p>
                {(["reading", "meadow"] as const).map((id) => (
                  <button
                    className={`corner-option ${game.corner === id ? "selected" : ""}`}
                    key={id}
                    aria-pressed={game.corner === id}
                    disabled={disabled}
                    onClick={() => void dispatch({ type: "corner", value: id })}
                  >
                    <span className={`swatch ${id}`}>
                      {id === "reading" ? "▤" : "❋"}
                    </span>
                    <span>
                      <strong>{t(`corner.${id}.name`)}</strong>
                      <small>{t(`corner.${id}.description`)}</small>
                    </span>
                    <span>{game.corner === id ? "✓" : "+"}</span>
                  </button>
                ))}
                <button
                  className="scarf-button"
                  disabled={disabled}
                  aria-pressed={game.scarf}
                  onClick={() => void dispatch({ type: "scarf" })}
                >
                  <span>{t("scarf.name")}</span>
                  <strong>{t(game.scarf ? "scarf.off" : "scarf.on")}</strong>
                </button>
                <button className="primary" onClick={() => setTab("home")}>
                  {t("corners.back")}
                </button>
                <p className="footnote">{t("corners.footnote")}</p>
              </div>
            )}
            {tab === "album" && (
              <div className="panel">
                <p className="eyebrow">{t("album.eyebrow")}</p>
                <h2>{t("album.title")}</h2>
                <p className="muted">
                  {t("album.count", { count: game.memories.length })}
                </p>
                {game.memories.length === 0 && (
                  <div className="empty-album">
                    <span>▧</span>
                    <p>{t("album.empty")}</p>
                    <small>{t("album.emptyHelp")}</small>
                  </div>
                )}
                {game.memories.map((memory) => (
                  <article className="memory" key={memory.id}>
                    <div className={`memory-picture ${memory.id}`}>
                      <img src="assets/pet.svg" alt="" />
                      {memory.scarf && (
                        <img
                          className="memory-scarf"
                          src="assets/scarf.svg"
                          alt=""
                        />
                      )}
                      <span>{memory.id === "reading" ? "▤" : "❋"}</span>
                    </div>
                    <time dateTime={new Date(memory.at).toISOString()}>
                      {date(memory.at, {
                        day: "numeric",
                        month: "long",
                      })}
                    </time>
                    <h3>{t(`story.${memory.id}.title`)}</h3>
                    <p>
                      {memory.name} · {t(`corner.${memory.id}.name`)}
                      {memory.scarf ? ` · ${t("album.scarf")}` : ""}
                    </p>
                    <small>{t(`story.${memory.id}.text`)}</small>
                  </article>
                ))}
                <p className="footnote">{t("album.footnote")}</p>
              </div>
            )}
          </aside>
        </div>
        <footer>
          <span>{t("app.footer")}</span>
          <span>{t("app.version", { xp: game.xp })}</span>
        </footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={() => setSettings(false)}
        onClose={() => setSettings(false)}
      >
        <div className="dialog-header">
          <h2>{t("settings.title")}</h2>
          <button
            className="icon-button"
            aria-label={t("settings.close")}
            onClick={() => setSettings(false)}
          >
            ×
          </button>
        </div>
        <LanguagePicker />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void dispatch({ type: "name", value: name });
          }}
        >
          <label htmlFor="pet-name">{t("settings.name")}</label>
          <div className="name-form">
            <input
              id="pet-name"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <button disabled={disabled || !name.trim()}>
              {t("settings.saveName")}
            </button>
          </div>
        </form>
        <button
          className="setting-row"
          aria-pressed={game.reducedMotion}
          disabled={disabled}
          onClick={() => void dispatch({ type: "motion" })}
        >
          <span>{t("settings.motion")}</span>
          <strong>
            {t(game.reducedMotion ? "settings.on" : "settings.off")}
          </strong>
        </button>
        <button className="setting-row" onClick={exportSave}>
          {t("settings.export")} <span>↓</span>
        </button>
        <button
          className="setting-row"
          disabled={busy}
          onClick={() => importInput.current?.click()}
        >
          {t("settings.import")} <span>↑</span>
        </button>
        <input
          ref={importInput}
          data-testid="import-save"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void importSave(file);
          }}
        />
        <p className="muted">{t("settings.storage")}</p>
        <p className="footnote">{t("settings.habits")}</p>
        <p className="feedback" aria-live="polite">
          {say(error ?? message)}
        </p>
      </dialog>
    </div>
  );
}
