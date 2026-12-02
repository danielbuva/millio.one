import {
  chimesAfterGong,
  chimesBeforeGong,
  chimeTimings,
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
  function chimeButton(chime: Chime) {
    return (
      <button
        key={chime}
        type="button"
        aria-pressed={settings.chime === chime}
        className={chime === "gong" ? "gong-option" : undefined}
        onClick={() => {
          const selected = chime === settings.chime ? "none" : chime;
          change({ ...settings, chime: selected });
          hear(selected);
        }}
      >
        {chime === "gong" ? <span className="bowl">{gongLabel}</span> : chime}
      </button>
    );
  }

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
            <fieldset className="breathe-form-group">
              <legend>chimes.</legend>
              <div
                className="chime-choices"
                data-expanded={settings.chime === "gong"}
              >
                <div className="chime-side">
                  {chimesBeforeGong.map(chimeButton)}
                </div>
                {chimeButton("gong")}
                <span className="gong-height" aria-hidden="true">
                  {gongLabel}
                </span>
                <div className="chime-side">
                  {chimesAfterGong.map(chimeButton)}
                </div>
              </div>
            </fieldset>
            <fieldset className="breathe-form-group chime-timing">
              <legend>play chimes on.</legend>
              <div className="space-around">
                {chimeTimings.map(([timing, label]) => (
                  <button
                    key={timing}
                    type="button"
                    aria-pressed={settings.chimeTiming === timing}
                    onClick={() => change({ ...settings, chimeTiming: timing })}
                  >
                    {label}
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
                    aria-pressed={
                      !settings.customDuration &&
                      Number(settings.minutes) === amount
                    }
                    onClick={() =>
                      change({
                        ...settings,
                        minutes: String(amount),
                        customDuration: false,
                      })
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
                      customDuration: false,
                    })
                  }
                >
                  no timer
                </button>
              </div>
              <div
                className="duration-entry"
                data-selected={settings.customDuration}
              >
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
                    change({
                      ...settings,
                      minutes: event.currentTarget.value,
                      customDuration: true,
                    })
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
