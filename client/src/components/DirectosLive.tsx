import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import type { Stream } from "@/lib/api";
import { Empty, Skel } from "./ui-vants";
import {
  buildEmbedUrl,
  filterChannelsByPlatform,
  formatLiveAlertSummary,
  mergeLiveChannels,
  type DirectoInt,
  type LiveChannelItem,
  type StreamPlatform,
} from "@/lib/liveStreams";

/**
 * Hook compartido para consultar los directos en vivo de Twitch y Kick de la comunidad VANTS.
 * Se refresca automáticamente cada 45 segundos.
 */
export function useDirectosLive() {
  const intQ = useApi<{ directos: DirectoInt[] }>("/int/directos", { refetchMs: 45_000 });
  const twQ = useApi<{ streams: Stream[]; total_canales?: number }>("/api/twitch/directos?limite=24", {
    refetchMs: 45_000,
  });

  const channels = useMemo(
    () => mergeLiveChannels(intQ.data?.directos, twQ.data?.streams),
    [intQ.data?.directos, twQ.data?.streams],
  );
  const liveChannels = useMemo(() => channels.filter((c) => c.enVivo), [channels]);

  return {
    channels,
    liveChannels,
    liveCount: liveChannels.length,
    isLoading: intQ.isLoading && twQ.isLoading,
    error: intQ.error && twQ.error ? intQ.error : null,
    refetch: () => {
      intQ.refetch();
      twQ.refetch();
    },
  };
}

function PlatformTag({ plataforma }: { plataforma: StreamPlatform }) {
  const isKick = plataforma === "kick";
  return (
    <span
      className="tag"
      style={{
        color: isKick ? "#53fc18" : "#a970ff",
        borderColor: isKick ? "rgba(83,252,24,.38)" : "rgba(169,112,255,.38)",
        background: "rgba(10,10,11,.85)",
      }}
    >
      {isKick ? "Kick" : "Twitch"}
    </span>
  );
}

/**
 * Reproductor integrado para quedarse viendo el directo de Twitch o Kick dentro de VANTS,
 * con acceso directo para abrirlo en Twitch/Kick en otra pestaña si lo prefieren.
 */
export function ReproductorEnVivo({
  stream,
  onClose,
}: {
  stream: LiveChannelItem;
  onClose: () => void;
}) {
  const hostname = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const embedSrc = buildEmbedUrl(stream.plataforma, stream.canal, hostname);
  const platformLabel = stream.plataforma === "kick" ? "Kick" : "Twitch";

  return (
    <section
      className="panel overflow-hidden grid"
      style={{ borderColor: "rgba(255,13,46,.7)", boxShadow: "inset 0 2px 0 var(--rojo)" }}
      data-testid="reproductor-en-vivo"
      aria-label={`Directo en vivo de ${stream.nombre} en ${platformLabel}`}
    >
      <div
        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b"
        style={{
          borderColor: "var(--linea-suave)",
          background: "linear-gradient(90deg, rgba(255,13,46,.16) 0%, var(--grafito-2) 60%)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="tag tag-rojo">
            <span className="dot-live" /> EN VIVO
          </span>
          <PlatformTag plataforma={stream.plataforma} />
          <strong className="d-3 truncate">{stream.nombre}</strong>
          {stream.juego && <span className="small muted hidden sm:inline">· {stream.juego}</span>}
          {stream.espectadores != null && (
            <span className="text-xs num muted">· {stream.espectadores} espectadores</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={stream.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
            data-testid="reproductor-ir-plataforma"
          >
            Abrir en {platformLabel} ↗
          </a>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            data-testid="reproductor-cerrar"
          >
            Cerrar
          </button>
        </div>
      </div>

      <div className="relative w-full aspect-video bg-black">
        <iframe
          key={stream.key}
          src={embedSrc}
          title={`Directo de ${stream.nombre} en ${platformLabel}`}
          className="absolute inset-0 w-full h-full border-0"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>

      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs muted border-t" style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-1)" }}>
        <span className="truncate">{stream.titulo || `Emitiendo en directo desde ${platformLabel}.`}</span>
        <span>Viendo dentro de VANTS · También puedes abrirlo en {platformLabel}.</span>
      </div>
    </section>
  );
}

/**
 * Alerta roja visible cuando alguien está en vivo (en Comunidad y en el Perfil Público del jugador).
 * Permite quedarse viendo el directo aquí en VANTS o ir directamente a Twitch/Kick.
 */
export function AlertaLiveRoja({
  channels,
  context,
  onWatchInVants,
}: {
  channels: readonly LiveChannelItem[];
  context: "comunidad" | "perfil";
  onWatchInVants: (stream: LiveChannelItem) => void;
}) {
  if (!channels.length) return null;
  const principal = channels[0];
  const platformLabel = principal.plataforma === "kick" ? "Kick" : "Twitch";
  const resumen = formatLiveAlertSummary(channels);

  return (
    <div
      role="status"
      className="panel panel-pad grid gap-4"
      style={{
        borderColor: "rgba(255, 13, 46, 0.85)",
        background: "linear-gradient(90deg, rgba(255, 13, 46, 0.24) 0%, rgba(255, 13, 46, 0.08) 45%, var(--grafito-1) 100%)",
        boxShadow: "inset 3px 0 0 var(--rojo)",
      }}
      data-testid={context === "perfil" ? "alerta-live-perfil" : "alerta-live-comunidad"}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <span
            className="mt-1.5 shrink-0 inline-block rounded-full"
            style={{
              width: 10,
              height: 10,
              background: "var(--rojo)",
              boxShadow: "0 0 0 4px rgba(255,13,46,.28)",
            }}
            aria-hidden="true"
          />
          <div className="min-w-0 grid gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tag tag-rojo">
                <span className="dot-live" /> ALERTA EN VIVO
              </span>
              <PlatformTag plataforma={principal.plataforma} />
              {principal.espectadores != null && (
                <span className="text-xs num" style={{ color: "#ff8c9a" }}>
                  {principal.espectadores} viendo ahora
                </span>
              )}
            </div>
            <div className="d-3 text-white">{resumen}</div>
            {principal.titulo && (
              <p className="small muted line-clamp-1">
                {principal.juego ? `${principal.juego} · ` : ""}
                {principal.titulo}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            className="btn btn-sm btn-rojo"
            onClick={() => onWatchInVants(principal)}
            data-testid={context === "perfil" ? "btn-ver-vants-perfil" : "btn-ver-vants-alerta"}
          >
            Ver aquí en VANTS
          </button>
          <a
            href={principal.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
            data-testid={context === "perfil" ? "link-ir-plataforma-perfil" : "link-ir-plataforma-alerta"}
          >
            Ir a {platformLabel} ↗
          </a>
        </div>
      </div>

      {channels.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t" style={{ borderColor: "rgba(255,13,46,.25)" }}>
          <span className="text-xs uppercase tracking-wider muted">También en vivo:</span>
          {channels.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => onWatchInVants(s)}
              className="tag hover:border-[var(--rojo)] cursor-pointer transition-colors"
              style={{ gap: 6, background: "var(--negro)" }}
              data-testid={"alerta-canal-" + s.plataforma + "-" + s.canal}
            >
              <span className="dot-live" />
              <span>{s.nombre}</span>
              <span style={{ color: s.plataforma === "kick" ? "#53fc18" : "#a970ff" }}>
                {s.plataforma === "kick" ? "Kick" : "Twitch"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Hub de directos en vivo (Twitch y Kick) integrado en Comunidad y /en-vivo.
 */
export function DirectosComunidad({
  activeStream,
  onSelectStream,
}: {
  activeStream: LiveChannelItem | null;
  onSelectStream: (stream: LiveChannelItem | null) => void;
}) {
  const { channels, liveChannels, isLoading, error, refetch } = useDirectosLive();
  const [platform, setPlatform] = useState<"todos" | StreamPlatform>("todos");

  const filtrados = useMemo(
    () => filterChannelsByPlatform(channels, platform),
    [channels, platform],
  );
  const vivos = useMemo(() => filtrados.filter((c) => c.enVivo), [filtrados]);
  const desconectados = useMemo(() => filtrados.filter((c) => !c.enVivo), [filtrados]);

  return (
    <div className="grid gap-6" data-testid="directos-twitch-kick">
      {activeStream && (
        <ReproductorEnVivo stream={activeStream} onClose={() => onSelectStream(null)} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por plataforma">
          {(
            [
              ["todos", "Todos"],
              ["twitch", "Twitch"],
              ["kick", "Kick"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={"btn btn-sm " + (platform === id ? "btn-rojo" : "btn-ghost")}
              aria-pressed={platform === id}
              onClick={() => setPlatform(id)}
              data-testid={"filtro-directos-" + id}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="small muted num">
            {liveChannels.length > 0 ? (
              <span style={{ color: "#ff5468", fontWeight: 700 }}>
                {liveChannels.length} {liveChannels.length === 1 ? "en vivo" : "en vivo"}
              </span>
            ) : (
              "0 en vivo ahora"
            )}
            {channels.length > 0 ? ` · ${channels.length} canales` : ""}
          </span>
          <Link href="/perfil/ajustes" className="btn btn-sm" data-testid="link-vincular-directo">
            Vincular mi Twitch / Kick
          </Link>
        </div>
      </div>

      {isLoading ? (
        <Skel h={180} n={2} />
      ) : error && channels.length === 0 ? (
        <Empty
          code="directos · sin conexión"
          title="No se pudieron consultar los directos"
          text="Intenta actualizar en unos segundos para comprobar qué canales de Twitch y Kick están en vivo."
          action={
            <button type="button" className="btn btn-sm btn-rojo" onClick={refetch}>
              Reintentar
            </button>
          }
        />
      ) : (
        <>
          {vivos.length > 0 ? (
            <div className="grid gap-4">
              <div className="flex items-center gap-2">
                <span className="dot-live" />
                <span className="eyebrow" style={{ color: "#ff5468" }}>
                  Emitiendo ahora · Elige ver en VANTS o abrir en la plataforma
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="directos-en-vivo-grid">
                {vivos.map((s) => {
                  const isWatching = activeStream?.key === s.key;
                  const platformLabel = s.plataforma === "kick" ? "Kick" : "Twitch";
                  return (
                    <article
                      key={s.key}
                      className="panel overflow-hidden flex flex-col"
                      style={{
                        borderColor: isWatching ? "var(--rojo)" : "rgba(255,13,46,.45)",
                        boxShadow: isWatching ? "inset 0 2px 0 var(--rojo)" : undefined,
                      }}
                      data-testid={"card-directo-" + s.plataforma + "-" + s.canal}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectStream(s)}
                        className="relative block w-full aspect-video bg-[var(--grafito-2)] overflow-hidden text-left cursor-pointer group"
                        aria-label={`Ver directo de ${s.nombre} en VANTS`}
                      >
                        {s.miniatura ? (
                          <img
                            src={s.miniatura}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div
                            className="w-full h-full grid place-items-center"
                            style={{
                              background:
                                s.plataforma === "kick"
                                  ? "radial-gradient(circle at 50% 40%, rgba(83,252,24,.18), var(--negro))"
                                  : "radial-gradient(circle at 50% 40%, rgba(169,112,255,.22), var(--negro))",
                            }}
                          >
                            <span className="d-2" style={{ color: s.plataforma === "kick" ? "#53fc18" : "#a970ff" }}>
                              {platformLabel.toUpperCase()} LIVE
                            </span>
                          </div>
                        )}
                        <span
                          className="absolute left-2.5 top-2.5 tag tag-rojo"
                          style={{ background: "rgba(10,10,11,.9)" }}
                        >
                          <span className="dot-live" /> EN VIVO
                          {s.espectadores != null ? ` · ${s.espectadores}` : ""}
                        </span>
                        <span className="absolute right-2.5 top-2.5">
                          <PlatformTag plataforma={s.plataforma} />
                        </span>
                      </button>

                      <div className="p-4 grid gap-3 flex-1 content-between">
                        <div className="grid gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="d-3 truncate">{s.nombre}</strong>
                            {s.juego && <span className="text-xs muted truncate">{s.juego}</span>}
                          </div>
                          {s.titulo && <p className="small muted line-clamp-2">{s.titulo}</p>}
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: "var(--linea-suave)" }}>
                          <button
                            type="button"
                            onClick={() => onSelectStream(s)}
                            className={"btn btn-sm flex-1 " + (isWatching ? "btn-ghost" : "btn-rojo")}
                            data-testid={"btn-watch-vants-" + s.plataforma + "-" + s.canal}
                          >
                            {isWatching ? "Viendo en VANTS" : "Ver en VANTS"}
                          </button>
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm"
                            data-testid={"link-external-" + s.plataforma + "-" + s.canal}
                          >
                            Ir a {platformLabel} ↗
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            <Empty
              code={platform === "todos" ? "twitch · kick · 0 en vivo" : `${platform} · 0 en vivo`}
              title="Ningún canal está en vivo en este momento"
              text="Cuando un jugador registrado empiece directo en Twitch o Kick, aparecerá aquí con alerta roja para verlo dentro de VANTS o ir directo a su canal."
              action={
                <Link href="/perfil/ajustes" className="link-arrow">
                  Conectar mi canal de Twitch o Kick →
                </Link>
              }
            />
          )}

          {desconectados.length > 0 && (
            <div className="grid gap-3 pt-2">
              <div className="eyebrow">Canales registrados de la comunidad (desconectados)</div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="directos-offline-grid">
                {desconectados.map((d) => (
                  <a
                    key={d.key}
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="panel panel-pad flex items-center justify-between gap-3 hover:bg-[var(--grafito-2)] transition-colors"
                    data-testid={"directo-offline-" + d.plataforma + "-" + d.canal}
                  >
                    <div className="min-w-0">
                      <div className="d-3 truncate">{d.nombre}</div>
                      <span className="text-xs muted">Desconectado · Abrir canal ↗</span>
                    </div>
                    <PlatformTag plataforma={d.plataforma} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
