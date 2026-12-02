import {
  chimes,
  type BreathSettings,
  gongLabel,
  maxTimedMinutes,
  minutes,
  paces,
  phaseSeconds,
  validDuration,
  volumeSteps,
  type Chime,
} from "./session";

export function Setup({
  settings,
  change,
  hear,
}: {
  settings: BreathSettings;
  change: (next: BreathSettings) => void;
  hear: (selected: Chime) => void;
}) {
  const seconds = phaseSeconds(settings.pace);
  return (
    <div className="original-breath-setup">
      <h1>breathe.</h1>
      <div className="breathe-form-wrapper">
        <div className="page-container">
          <div className="breathe-form">
            <fieldset className="breathe-form-group">
              <legend>breaths per minute.</legend>
              <div className="space-around">
                {paces.map((pace) => (
                  <button
                    key={pace}
                    type="button"
                    aria-pressed={pace === settings.pace}
                    onClick={() => change({ ...settings, pace })}
                  >
                    {pace}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset
              className={`breathe-form-group chimes${settings.chime === "gong" ? " show-gong" : ""}`}
            >
              <legend>chimes.</legend>
              <div className="space-around">
                {chimes.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={settings.chime === c}
                    className={c === "gong" ? "gong-option" : undefined}
                    onClick={() => {
                      const selected = c === settings.chime ? "none" : c;
                      change({ ...settings, chime: selected });
                      hear(selected);
                    }}
                  >
                    {c === "gong" ? (
                      <>
                        <span className="space-holder" aria-hidden="true">
                          {gongLabel}
                        </span>
                        <span className="bowl">{gongLabel}</span>
                      </>
                    ) : (
                      c
                    )}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="breathe-form-group volume">
              <label htmlFor="breath-volume">volume</label>
              <div className="volume-meter">
                <div className="volume-steps" aria-hidden="true">
                  {Array.from(
                    { length: volumeSteps },
                    (_, index) => index + 1,
                  ).map((step) => (
                    <span
                      key={step}
                      data-filled={
                        step <= Math.round(settings.volume * volumeSteps)
                      }
                    />
                  ))}
                </div>
                <input
                  id="breath-volume"
                  type="range"
                  value={settings.volume}
                  min={0}
                  max={1}
                  step={1 / volumeSteps}
                  aria-valuetext={`${Math.round(settings.volume * 100)}%`}
                  onChange={(event) =>
                    change({
                      ...settings,
                      volume: event.currentTarget.valueAsNumber,
                    })
                  }
                />
              </div>
            </div>
            <fieldset
              className="duration-options"
              aria-label="session duration"
            >
              <legend>session duration.</legend>
              <div className="duration-choices">
                {minutes.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    aria-pressed={Number(settings.minutes) === amount}
                    onClick={() =>
                      change({ ...settings, minutes: String(amount) })
                    }
                  >
                    {amount} min
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={settings.minutes === null}
                  onClick={() =>
                    change({
                      ...settings,
                      minutes: settings.minutes === null ? "3" : null,
                    })
                  }
                >
                  no timer
                </button>
              </div>
              <div className="duration-entry">
                <input
                  type="number"
                  inputMode="numeric"
                  id="breath-minutes"
                  min={1}
                  max={maxTimedMinutes}
                  step={1}
                  value={settings.minutes ?? ""}
                  placeholder="—"
                  aria-invalid={!validDuration(settings.minutes)}
                  aria-describedby={
                    !validDuration(settings.minutes)
                      ? "breath-duration-error"
                      : undefined
                  }
                  onChange={(event) =>
                    change({ ...settings, minutes: event.currentTarget.value })
                  }
                />
                <label htmlFor="breath-minutes">minutes</label>
              </div>
              {!validDuration(settings.minutes) && (
                <p id="breath-duration-error">
                  enter a positive whole number of minutes.
                </p>
              )}
            </fieldset>
            <div className="breathe-form-group">
              {[
                ["inhale", "inhale through your nose"],
                ["full", "hold"],
                ["exhale", "exhale through your nose"],
                ["empty", "hold"],
              ].map(([id, label]) => (
                <div className="breath-row" key={id}>
                  <p>{label}</p>
                  <p>{seconds} sec</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
