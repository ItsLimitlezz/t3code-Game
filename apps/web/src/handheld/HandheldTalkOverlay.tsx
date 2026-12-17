import { T, useGT, Var } from "gt-react";

import { VoiceLevelLine } from "~/components/chat/VoiceLevelLine";
import { useVoiceTranscriptionDestination } from "~/speech/useEnvironmentSpeechInput";
import {
  useRetainedVoiceInputSession,
  useVoiceInputSessionActivity,
  useVoiceInputSessionSnapshot,
  type VoiceInputSession,
} from "~/speech/voiceInputSession";
import { textDirection } from "~/textDirection";

import { useHandheldStore } from "./handheldStore";

/** Covers the app with what is being heard, readable at arm's length, while the trigger is held. */
export function HandheldTalkOverlay() {
  const talking = useHandheldStore((state) => state.talking);
  const { session } = useRetainedVoiceInputSession(useVoiceTranscriptionDestination());
  return talking && session ? <TalkSurface session={session} /> : null;
}

function TalkSurface({ session }: { session: VoiceInputSession }) {
  const gt = useGT();
  const { state, target } = useVoiceInputSessionSnapshot(session);
  const preview = useVoiceInputSessionActivity(
    session,
    target?.ownerKey ?? null,
    (activity) => activity.preview,
  );
  const words = preview ? `${preview.committed}${preview.tentative}`.trim() : "";
  return (
    <div
      role="status"
      aria-label={gt`Listening`}
      className="absolute inset-x-0 top-14 bottom-12 z-60 flex flex-col items-center justify-center gap-8 bg-background px-24 pb-6"
    >
      {target?.label ? (
        <p className="max-w-full truncate text-muted-foreground text-sm">
          <T>
            To <Var>{target.label}</Var>
          </T>
        </p>
      ) : null}
      {/* Anchored to its end, so the newest words stay in view when they overflow. */}
      <div className="flex max-h-[55%] min-h-32 w-full max-w-4xl flex-col justify-end overflow-hidden">
        <p
          dir={textDirection(words)}
          className="text-balance text-center font-medium text-3xl leading-snug"
        >
          {words === "" ? (
            <span className="text-muted-foreground">
              {state.phase === "preparing" ? (
                <T>Opening the microphone…</T>
              ) : (
                <T context="the microphone is on">Listening</T>
              )}
            </span>
          ) : (
            <>
              {preview?.committed}
              <span className="text-muted-foreground">{preview?.tentative}</span>
            </>
          )}
        </p>
      </div>
      <VoiceLevelLine
        subscribe={session.subscribeLevel}
        history={session.getLevelHistory()}
        fadeEdges="symmetric"
        className="h-20 w-full max-w-3xl text-primary"
      />
    </div>
  );
}
