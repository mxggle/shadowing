import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { ArrowLeft, BookOpen, Check, ExternalLink, Film, FolderOpen, Headphones, LibraryBig, LoaderCircle, Plus, RefreshCw, Search, X, Tv } from "lucide-react";
import { api } from "../lib/api";
import {
  defaultFilter, enrich, episodeMatches, getSavedSources, languages, libraryKey, matches,
  parseSource, sameSource, sampleCount, studyLanguage,
  type DiscoveryMetadata, type Filter, type Kind, type Source,
} from "../lib/discovery";
import { createLibraryCatalog } from "../lib/libraryCatalog";
import { locale, t, tk } from "../lib/i18n";
import { languageName, linkAction } from "../lib/imports";
import { formatTime } from "../lib/time";
import { useApp } from "../store";
import { LibraryCoach } from "./guide/LibraryCoach";
import { Button, fieldClass, IconButton, TextLink } from "./ui";

const labels: Record<Kind, string> = {
  feed: tk("播客"), episode: tk("播客单集"), yt: "YouTube", channel: tk("YouTube 频道"),
  playlist: tk("YouTube 播放列表"), site: tk("学习网站"), git: "GitHub", audio: tk("音频"), video: tk("视频"),
};
const language = (code: string) => code === "other" ? t("其他语言") : languageName(code, code);
const sources = (n: number) => t("{n} 个来源", { n });
const episodes = (n: number) => t("{n} 集", { n });
const timedLabel = (n: number) => t("{n} 集有时间轴链接", { n });
const coverRequests = new Map<string, Promise<string>>();
const directory = createLibraryCatalog();

function Cover({ source, large = false }: { source: Source; large?: boolean }) {
  const { cover, kind } = source;
  const ref = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<string>();
  const film = ["yt", "playlist", "video"].includes(kind);
  const Icon = kind === "channel" ? Tv : film ? Film : ["feed", "episode", "audio"].includes(kind) ? Headphones : BookOpen;
  useEffect(() => {
    setImage(undefined);
    if (!cover || !ref.current) return;
    let disposed = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || disposed) return;
      observer.disconnect();
      let request = coverRequests.get(cover);
      if (!request) {
        request = api.discovery.cover(cover).finally(() => coverRequests.delete(cover));
        coverRequests.set(cover, request);
      }
      request.then((data) => { if (!disposed) setImage(data); }).catch(() => {});
    }, { rootMargin: "80px" });
    observer.observe(ref.current);
    return () => { observer.disconnect(); disposed = true; };
  }, [cover]);
  const size = large ? (film ? "w-44" : "w-24") : (film ? "w-28" : "w-[72px]");
  return (
    <div ref={ref} className={`relative grid shrink-0 place-items-center overflow-hidden rounded-[10px] bg-fill text-muted ${size} ${film ? "aspect-video" : "aspect-square"}`}>
      {image ? <img src={image} alt="" referrerPolicy="no-referrer" className={`absolute inset-0 size-full ${kind === "site" ? "object-contain" : "object-cover"}`} onError={() => setImage(undefined)} />
        : <Icon size={large ? 32 : 24} strokeWidth={1.45} aria-hidden />}
    </div>
  );
}

function LanguageOptions() {
  return languages.map((code) => <option key={code} value={code}>{language(code)}</option>);
}

function FilterBar({ filter: f, change, study }: { filter: Filter; change(patch: Partial<Filter>): void; study: string }) {
  const all = t("全部语言");
  return (
    <div className="flex flex-wrap items-center gap-2 px-6 pb-4">
      <select className={fieldClass + " max-w-60 shrink-0"} value={f.language} aria-label={t("素材语言")} onChange={(e) => change({ language: e.target.value })}>
        <option value="follow">{t("跟随学习语言")} · {study === "all" ? all : language(study)}</option>
        <option value="all">{all}</option>
        <LanguageOptions />
      </select>
      <select className={fieldClass + " max-w-36 shrink-0"} value={f.kind} aria-label={t("来源类型")} onChange={(e) => change({ kind: e.target.value as Filter["kind"] })}>
        <option value="all">{t("全部来源")}</option>
        {(["feed", "yt", "audio", "video", "site", "git"] as const).map((kind) => <option key={kind} value={kind}>{t(labels[kind])}</option>)}
      </select>
      <select className={fieldClass + " max-w-32 shrink-0"} value={f.minutes} aria-label={t("时长")} onChange={(e) => change({ minutes: Number(e.target.value) })}>
        <option value={0}>{t("不限时长")}</option>
        {[3, 5, 10].map((n) => <option key={n} value={n}>{t("{n} 分钟内", { n })}</option>)}
      </select>
      <label className="flex h-8 items-center gap-1.5 px-1.5 text-[13px] whitespace-nowrap">
        <input type="checkbox" checked={f.timed} onChange={(e) => change({ timed: e.target.checked })} />{t("有时间轴")}
      </label>
    </div>
  );
}

function Card({ source, filter, saved, select, toggle }: {
  source: Source; filter: Filter; saved: boolean; select(): void; toggle(): void;
}) {
  const count = sampleCount(source, filter);
  const timed = sampleCount(source, { ...filter, timed: true });
  const action = saved ? t("从我添加的移除") : t("添加到我的素材");
  return (
    <article className="flex items-start gap-1 rounded-xl border border-line p-3 transition-colors hover:bg-hover">
      <button onClick={select} className="flex min-w-0 flex-1 items-center gap-3 text-left" title={source.title}>
        <Cover source={source} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="line-clamp-2 text-[14px] leading-snug font-semibold break-words">{source.title}</span>
          <span className="truncate text-[12px] text-muted">{language(source.language)} · {t(labels[source.kind])}{count > 0 && " · " + episodes(count)}</span>
          <span className="truncate text-[11px] text-muted">{timed ? timedLabel(timed) : source.author || new URL(source.url).hostname}</span>
        </span>
      </button>
      <IconButton title={action} aria-label={action + " · " + source.title} active={saved} aria-pressed={saved} onClick={toggle}>
        {saved ? <Check /> : <Plus />}
      </IconButton>
    </article>
  );
}

const close = () => useApp.getState().setDiscoveryOpen(false);

// Recheck on installation or when a plugin is toggled in Settings. URL and
// feed are kept together so a slow catalog response can't affect a new link.
function useLinkAction(url: string, feed?: string) {
  const plugins = useApp((s) => s.plugins);
  const [result, setResult] = useState<{ url: string; feed?: string; action: Awaited<ReturnType<typeof linkAction>> }>();
  useEffect(() => {
    if (!url) return;
    let stale = false;
    linkAction(url, feed).then((action) => {
      if (!stale) setResult({ url, feed, action });
    }).catch(() => { if (!stale) setResult(undefined); });
    return () => { stale = true; };
  }, [url, feed, plugins]);
  return result?.url === url && result.feed === feed ? result.action : undefined;
}

function openLink(url: string, language: string, feed?: string) {
  void useApp.getState().openImport(url, { feed, language: language === "other" ? "" : language });
}

function ImportButton({ action, primary, onClick }: {
  action: ReturnType<typeof useLinkAction>; primary?: boolean; onClick(): void;
}) {
  if (!action || action === "external") return null;
  const disabled = action === "disabled";
  return (
    <Button type="button" primary={primary} onClick={disabled ? () => useApp.getState().showPlugins() : onClick}>
      {disabled ? t("启用导入插件") : t("从链接导入")}
    </Button>
  );
}

export default function Discovery() {
  const { sources: catalog, status, checkedAt } = useStore(directory.store);
  useEffect(directory.watch, []);
  const refreshing = status === "checking";
  const refreshTitle = checkedAt
    ? t("刷新精选资源 · 上次检查 {time}", { time: new Date(checkedAt).toLocaleString(locale()) })
    : t("刷新精选资源");
  const syncMessage = {
    idle: "", checking: t("正在检查精选资源…"), updated: t("精选资源已更新"),
    current: t("已是最新目录"), offline: t("正在使用本地目录"),
    failed: t("刷新失败，已保留当前目录"), unsaved: t("目录已加载，但未能缓存到本机"),
  }[status];
  const guide = useApp((s) => s.guide.language);
  const downloading = useApp((s) => s.downloads.some((d) => d.state !== "failed"));
  const blocked = useApp((s) => !!s.linkImport || s.settingsOpen);
  const study = studyLanguage("follow", guide);
  const tour = useApp((s) => s.libraryTour === "source");
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [mine, setMine] = useState(false);
  const [filter, setFilter] = useState<Filter>(defaultFilter);
  const [saved, setSaved] = useState(getSavedSources);
  const [detail, setDetail] = useState<Source>();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [limit, setLimit] = useState(24);
  const selected = studyLanguage(filter.language, guide);
  const collection = mine ? saved ?? [] : catalog;
  const items = collection.filter((s) => matches(s, filter, selected));
  const find = (s: Source) => saved?.find((a) => sameSource(a, s));
  const back = () => { setDetail(undefined); setAdding(false); setError(""); setNotice(""); };

  function addSource() {
    if (tour) useApp.getState().endLibraryTour();
    back();
    setAdding(true);
  }

  async function openFolder() {
    const before = useApp.getState().folder;
    try {
      await useApp.getState().chooseFolder();
      const app = useApp.getState();
      if (app.folder === before) return;
      if (!app.shelfOpen) app.toggleShelf();
      app.setBookOpen(false);
      close();
    } catch (e) {
      setError(String(e));
    }
  }

  // Keep the current search and episode list when the import sheet or plugin settings take over.
  useLayoutEffect(() => {
    const node = dialog.current!;
    if (!blocked) node.showModal();
    return () => node.close();
  }, [blocked]);

  const change = (patch: Partial<Filter>) => {
    setFilter((prev) => ({ ...prev, ...patch }));
    setLimit(24);
    list.current?.scrollTo(0, 0);
    setNotice("");
  };

  function write(data: Source[]) {
    try {
      if (!saved) return false;
      localStorage.setItem(libraryKey, JSON.stringify(data));
      setSaved(data);
      setError("");
      return true;
    } catch {
      setError(t("无法保存素材库，请检查本机存储空间。"));
      return false;
    }
  }

  function toggle(s: Source) {
    if (!saved) return;
    const existing = find(s);
    if (!write(existing ? saved.filter((a) => a !== existing) : [s, ...saved])) return;
    if (mine && existing) back();
    setNotice(existing ? t("已移除来源，保留本地文件和练习记录。") : t("已加入「我添加的」"));
  }

  function add(s: Source) {
    if (!saved) return;
    if (find(s)) { setError(t("已在「我添加的」中，无需重复添加。")); return; }
    if (!write([s, ...saved])) return;
    back();
    setMine(true);
    change({ ...defaultFilter, language: study === "all" || study === s.language ? "follow" : "all" });
    setNotice(t("已加入「我添加的」"));
  }

  function replace(old: Source, updated: Source) {
    if (!saved) return;
    const original = find(old);
    if (original && saved.some((s) => s !== original && sameSource(s, updated))) {
      setError(t("已在「我添加的」中，无需重复添加。"));
      return;
    }
    if (original && !write(saved.map((s) => s === original ? updated : s))) return;
    setDetail(updated);
  }

  return (
    <dialog ref={dialog} aria-labelledby="discovery-title"
      className="m-auto h-[min(86vh,740px)] w-[min(94vw,920px)] overflow-hidden rounded-[18px] bg-paper text-fg shadow-lift backdrop:bg-black/30 dark:backdrop:bg-black/55"
      onCancel={(e) => { e.preventDefault(); if (adding || detail) back(); else close(); }}
      onMouseDown={(e) => { if (e.target === dialog.current) close(); }}>
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center gap-2 px-6 pt-5 pb-4">
          {adding || detail ? <IconButton title={t("返回")} onClick={back}><ArrowLeft /></IconButton> : <LibraryBig size={20} strokeWidth={1.65} />}
          <h2 id="discovery-title" className="mr-auto text-[18px] font-semibold">{adding ? t("添加来源") : t("素材库")}</h2>
          {!adding && !detail && <>
            <label className="relative flex min-w-0 items-center">
              <Search size={14} className="pointer-events-none absolute left-2.5 text-muted" />
              <input type="search" className={fieldClass + " max-w-52 pl-8"} value={filter.query} placeholder={t("搜索素材")} aria-label={t("搜索素材")} onChange={(e) => change({ query: e.target.value })} />
            </label>
            <Button disabled={downloading} onClick={() => void openFolder()}><FolderOpen size={15} />{t("打开文件夹")}</Button>
            <LibraryCoach step="source" show={tour && !!saved && !blocked} onNext={addSource}>
              <Button primary disabled={!saved} onClick={addSource}><Plus size={15} />{t("添加来源")}</Button>
            </LibraryCoach>
          </>}
          <IconButton title={t("关闭 (Esc)")} onClick={close}><X /></IconButton>
        </div>
        {(!saved || error) && <p role="alert" className="mx-6 mb-2 text-[13px] text-danger">{error || t("无法读取本机素材库，已暂停写入。")}</p>}
        {adding ? <AddSource catalog={catalog} initial={selected === "all" ? "other" : selected} save={add} clearError={() => setError("")} />
          : detail ? <Details catalog={catalog} source={find(detail) ?? detail} filter={filter} saved={!!find(detail)} toggle={() => toggle(detail)} update={(s) => replace(detail, s)} />
          : <>
            <div className="mb-4 flex items-center gap-2 px-6">
              {[false, true].map((personal) => (
                <Button key={String(personal)} primary={mine === personal} aria-pressed={mine === personal}
                  onClick={() => { setMine(personal); change(defaultFilter); }}>
                  {personal ? t("我添加的") + " " + (saved?.length ?? 0) : t("发现素材")}
                </Button>
              ))}
              <span className="ml-auto min-w-0 truncate text-[12px] text-muted" role="status">
                {notice || (!mine && syncMessage)}
              </span>
              <span className="shrink-0 text-[12px] text-muted" aria-live="polite">{sources(items.length)}</span>
              {!mine && <IconButton title={refreshTitle} aria-label={t("刷新精选资源")} disabled={refreshing}
                onClick={() => { setNotice(""); void directory.refresh(true); }}>
                <RefreshCw className={refreshing ? "animate-spin" : ""} />
              </IconButton>}
            </div>
            <FilterBar filter={filter} change={change} study={study} />
            <div ref={list} className="min-h-0 flex-1 overflow-y-auto border-t border-line px-6 pt-4 pb-6">
              {!items.length && <div className="flex h-full flex-col items-center justify-center gap-3 text-[13px] text-muted">
                <LibraryBig size={32} strokeWidth={1.25} />
                {mine && !saved?.length ? t("粘贴公开链接，或在发现页点加号收藏。") : <>
                  {t("没有符合条件的素材。")}
                  <TextLink onClick={() => change({ ...defaultFilter, language: "all" })}>{t("查看全部语言和来源")}</TextLink>
                </>}
              </div>}
              <div className="grid grid-cols-2 gap-3">
                {items.slice(0, limit).map((s) => <Card key={s.url} source={s} filter={filter} saved={!!find(s)}
                  select={() => { setDetail(s); setNotice(""); }} toggle={() => toggle(s)} />)}
              </div>
              {items.length > limit && <Button className="mx-auto mt-4" onClick={() => setLimit(limit + 24)}>{t("显示更多")}</Button>}
            </div>
            <p className="border-t border-line px-6 py-2.5 text-[11px] text-muted">{t("每档播客最多列出 100 集。时间轴以节目声明为准，筛选时长时会排除未知时长。")}</p>
          </>}
      </div>
    </dialog>
  );
}

function AddSource({ catalog, initial, save, clearError }: { catalog: Source[]; initial: string; save(s: Source): void; clearError(): void }) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState("");
  const [meta, setMeta] = useState<DiscoveryMetadata>();
  const [failed, setFailed] = useState(false);
  const parsed = parseSource(text, initial, catalog);
  const known = parsed && catalog.includes(parsed);
  const url = !known && parsed && !["audio", "video"].includes(parsed.kind) ? parsed.url : "";
  const pending = !!url && !failed && !meta;

  useEffect(() => {
    if (!url) return;
    let ignore = false;
    const timer = setTimeout(() => {
      api.discovery.read(url).then((m) => { if (!ignore) setMeta(m); })
        .catch(() => { if (!ignore) setFailed(true); });
    }, 500);
    return () => { ignore = true; clearTimeout(timer); };
  }, [url]);

  const entry = parsed && meta ? enrich(parsed, meta) : parsed;
  const detected = entry && catalog.find((s) => sameSource(entry, s));
  const suggested = detected?.language ?? (meta?.language && languages.includes(meta.language) ? meta.language : initial);
  const target = chosen || suggested;
  const feed = meta?.feedUrl ?? undefined;
  const action = useLinkAction(pending ? "" : (feed ?? entry?.url ?? ""), feed);
  return (
    <form className="mx-auto flex w-full max-w-[590px] flex-1 flex-col gap-4 overflow-y-auto px-6 pt-3 pb-8 text-[13px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (entry && !pending) save({ ...entry, language: target, title: name.trim() || entry.title, customName: !!name.trim() });
      }}>
      <label className="flex flex-col gap-1.5">{t("公开链接")}
        <input autoFocus type="text" inputMode="url" autoComplete="off" spellCheck={false} maxLength={2048}
          className={fieldClass} value={text} placeholder={t("粘贴音视频直链、播客、YouTube 或网页链接")}
          onChange={(e) => {
            const next = e.target.value;
            if (parseSource(next, initial, catalog)?.url !== parsed?.url) {
              setMeta(undefined); setFailed(false); setChosen(""); setName("");
            }
            clearError(); setText(next);
          }} />
        <span className="text-[12px] text-muted">{t("自动读取公开链接的标题和封面。请勿粘贴私密订阅或密钥。")}</span>
      </label>
      {text.trim() && !entry && <p role="alert" className="text-danger">{t("请输入有效的公开 HTTPS 链接。")}</p>}
      {entry && <div className="flex items-center gap-4 rounded-xl border border-line p-4">
        <Cover source={entry} />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[15px] font-semibold break-all">{name.trim() || entry.title}</p>
          <p className="mt-1 truncate text-muted">{t(labels[entry.kind])} · {entry.author || new URL(entry.url).hostname}</p>
          {pending && <p role="status" className="mt-1 text-muted">{t("正在读取来源…")}</p>}
          {failed && <p role="status" className="mt-1 text-muted">{t("暂时无法读取信息，仍可保存链接。")}</p>}
        </div>
      </div>}
      <div className="grid grid-cols-[minmax(0,1fr)_190px] items-end gap-3">
        <label className="flex min-w-0 flex-col gap-1.5">{t("名称（选填）")}
          <input className={fieldClass} maxLength={120} placeholder={entry?.title || t("自动识别")} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">{t("学习语言")}
          <select className={fieldClass} value={target} onChange={(e) => setChosen(e.target.value)}><LanguageOptions /></select>
        </label>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {entry && <ImportButton action={action} onClick={() => openLink(feed ?? entry.url, target, feed)} />}
        <Button primary type="submit" disabled={!entry || pending}>{t("添加到我的素材")}</Button>
      </div>
    </form>
  );
}

function Details({ catalog, source, filter, saved, toggle, update }: {
  catalog: Source[]; source: Source; filter: Filter; saved: boolean; toggle(): void; update(source: Source): void;
}) {
  const [meta, setMeta] = useState<DiscoveryMetadata>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const feed = source.kind === "feed";
  const available = meta?.episodes.filter((e) => episodeMatches(e, filter)) ?? [];
  const inspect = feed || attempt > 0;
  const url = source.url;
  const curated = catalog.some((s) => s.url === url);
  // Refresh saved metadata without overwriting the learner's own name or
  // language, including changes made while the network request was running.
  const onRead = useEffectEvent((data: DiscoveryMetadata) => {
    const next = enrich(source, data);
    if (source.customName || curated) next.title = source.title;
    if (curated && source.cover) next.cover = source.cover;
    setMeta(data);
    if (saved && JSON.stringify(next) !== JSON.stringify(source)) update(next);
  });

  useEffect(() => {
    if (!inspect) return;
    let ignore = false;
    setBusy(true);
    setError("");
    api.discovery.read(url).then((data) => {
      if (ignore) return;
      onRead(data);
      if (feed && !data.episodes.length) setError(t("无法读取单集，可以用插件重试或打开原站。"));
    }).catch(() => {
      if (!ignore) setError(feed ? t("无法读取单集，可以用插件重试或打开原站。") : t("暂时无法读取信息，仍可保存链接。"));
    }).finally(() => { if (!ignore) setBusy(false); });
    return () => { ignore = true; };
  }, [url, feed, inspect, attempt]);

  const refreshed = meta && {
    ...enrich(source, meta), title: source.title,
    // Prefer the curated thumbnail over publisher artwork with unknown dimensions.
    cover: curated && source.cover ? source.cover : meta.cover || source.cover,
  };
  const latest = refreshed ?? source;
  const open = () => api.discovery.open(source.url).catch(() => setError(t("无法打开原站。")));
  const feedUrl = meta?.feedUrl ?? undefined;
  const action = useLinkAction(feed && !meta && !error ? "" : (feedUrl ?? url), feedUrl);
  const showEpisodes = !!meta?.episodes.length;
  const canImportEpisode = action && action !== "external" && action !== "disabled";

  return (
    <div className="min-h-0 flex-1 overflow-y-auto border-t border-line px-6 pt-5 pb-6 text-[13px]">
      <div className="flex items-start gap-5">
        <Cover key={attempt} source={latest} large />
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-[12px] text-muted">{language(source.language)} · {t(labels[latest.kind])}</p>
          <h3 className="text-[18px] font-semibold break-words">{source.title}</h3>
          {latest.author && <p className="mt-1 text-muted">{latest.author}</p>}
          <p className="mt-1 truncate text-[12px] text-muted select-text" title={source.url}>{source.url}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(!showEpisodes || action === "disabled") &&
          <ImportButton primary action={action} onClick={() => openLink(feedUrl ?? url, source.language, feedUrl)} />}
        <Button onClick={open}><ExternalLink size={14} />{t("打开原站")}</Button>
        <Button onClick={toggle}>{saved ? t("从我添加的移除") : t("添加到我的素材")}</Button>
        {saved && <select className={fieldClass + " max-w-32"} aria-label={t("学习语言")} value={source.language}
          onChange={(e) => update({ ...latest, language: e.target.value })}><LanguageOptions /></select>}
        {!["audio", "video"].includes(source.kind) && <IconButton title={t("刷新来源")} disabled={busy} onClick={() => setAttempt(attempt + 1)}>
          <RefreshCw className={busy ? "animate-spin" : ""} /></IconButton>}
      </div>
      {action === "external" && ["playlist", "channel"].includes(source.kind) && <p className="mt-3 text-muted">{t("在原站选择视频，再将单条视频链接添加到素材库。")}</p>}
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      {busy && <p role="status" className="mt-4 flex items-center gap-2 text-muted"><LoaderCircle className="animate-spin" size={14} />{t("正在读取来源…")}</p>}
      {meta && meta.episodes.length > 0 && <div className="mt-6">
        <h4 className="mb-2 text-[12px] font-medium text-muted">{t("单集")} · {episodes(available.length)}</h4>
        {!available.length && <p className="text-muted">{t("最新单集中没有符合当前筛选条件的内容。")}</p>}
        {available.map((e, i) => (
          <div key={e.url + i} className="flex items-center gap-4 border-t border-line py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px]" title={e.title}>{e.title || t("单集")}</p>
              <p className="mt-1 text-[12px] text-muted">{[e.video ? t("视频") : t("音频"), e.duration && formatTime(e.duration), e.timed && t("有时间轴")].filter(Boolean).join(" · ")}</p>
            </div>
            {canImportEpisode && <Button disabled={busy} onClick={() => openLink(e.url, source.language, feedUrl)}>{t("从链接导入")}</Button>}
          </div>
        ))}
      </div>}
    </div>
  );
}
