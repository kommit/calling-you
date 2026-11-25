export class UI {
  private advance: (() => void) | null = null;
  private choice: ((index: number) => void) | null = null;
  private currentSource: string | null = null;
  private excerpts: Map<string, string>;

  readonly title = document.querySelector<HTMLElement>("#title-screen")!;
  readonly game = document.querySelector<HTMLElement>("#game-screen")!;
  readonly vn = document.querySelector<HTMLElement>("#vn-layer")!;
  readonly speaker = document.querySelector<HTMLElement>("#vn-speaker")!;
  readonly line = document.querySelector<HTMLElement>("#vn-line")!;
  readonly portrait = document.querySelector<HTMLElement>("#vn-portrait")!;
  readonly choices = document.querySelector<HTMLElement>("#vn-choices")!;
  readonly continueHint = document.querySelector<HTMLElement>("#vn-continue")!;
  readonly sourceBtn = document.querySelector<HTMLButtonElement>("#btn-source")!;
  readonly sourcePanel = document.querySelector<HTMLElement>("#source-panel")!;
  readonly sourceBody = document.querySelector<HTMLElement>("#source-body")!;
  readonly phone = document.querySelector<HTMLElement>("#phone-layer")!;
  readonly phoneFrom = document.querySelector<HTMLElement>("#phone-from")!;
  readonly phoneTune = document.querySelector<HTMLElement>("#phone-tune")!;
  readonly phoneLag = document.querySelector<HTMLElement>("#phone-lag")!;
  readonly ending = document.querySelector<HTMLElement>("#ending-layer")!;
  readonly endingTitle = document.querySelector<HTMLElement>("#ending-title")!;
  readonly endingText = document.querySelector<HTMLElement>("#ending-text")!;
  readonly objective = document.querySelector<HTMLElement>("#hud-objective")!;
  readonly sceneTitle = document.querySelector<HTMLElement>("#hud-scene")!;
  readonly hint = document.querySelector<HTMLElement>("#hud-hint")!;

  constructor(excerpts: Map<string, string>) {
    this.excerpts = excerpts;
    this.sourceBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleSource();
    });
    document.querySelector("#btn-source-close")?.addEventListener("click", () => {
      this.sourcePanel.hidden = true;
    });
    let pressedAdvance: (() => void) | null = null;
    document.addEventListener("pointerdown", () => {
      pressedAdvance = this.advance;
    }, { capture: true });
    document.addEventListener("click", (e) => {
      // A map press can open a dialogue before the browser dispatches its click.
      const sameLine = e.detail === 0 || pressedAdvance === this.advance;
      pressedAdvance = null;
      if (!sameLine || !this.sourcePanel.hidden) return;
      if (e.target instanceof Element && e.target.closest("button, a")) return;
      this.tryAdvance();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === " " || e.key === "Enter" || e.key === "z" || e.key === "Z") {
        if (!this.vn.hidden && this.choices.hidden) {
          e.preventDefault();
          this.tryAdvance();
        }
      }
      if (e.key === "Escape") this.sourcePanel.hidden = true;
    });
  }

  showTitle(): void {
    this.title.hidden = false;
    this.game.hidden = true;
    this.ending.hidden = true;
    this.hideVn();
    this.hidePhone();
  }

  showGame(): void {
    this.title.hidden = true;
    this.game.hidden = false;
    this.ending.hidden = true;
  }

  setScene(title: string, locationName: string): void {
    this.sceneTitle.textContent = `${title} · ${locationName}`;
  }

  setObjective(text: string): void {
    this.objective.textContent = text;
  }

  setHint(text: string): void {
    this.hint.textContent = text;
  }

  hideVn(): void {
    this.vn.hidden = true;
    this.choices.hidden = true;
    this.choices.replaceChildren();
    this.advance = null;
    this.choice = null;
  }

  hidePhone(): void {
    this.phone.hidden = true;
    this.phone.classList.remove("is-ringing");
    this.phoneLag.hidden = true;
  }

  showPhoneRing(from: string, ringtone: string): void {
    this.phone.hidden = false;
    this.phone.classList.add("is-ringing");
    this.phoneFrom.textContent = from;
    this.phoneTune.textContent = ringtone;
    this.phoneLag.hidden = true;
  }

  showPhoneTalk(from: string, lag?: string): void {
    this.phone.hidden = false;
    this.phone.classList.remove("is-ringing");
    this.phoneFrom.textContent = from;
    this.phoneTune.textContent = "通话中";
    if (lag) {
      this.phoneLag.hidden = false;
      this.phoneLag.textContent = `时差 ${lag}`;
    } else {
      this.phoneLag.hidden = true;
    }
  }

  async showLine(opts: {
    speakerName: string | null;
    color: string;
    text: string;
    sourceId?: string;
    phone?: boolean;
  }): Promise<void> {
    this.vn.hidden = false;
    this.choices.hidden = true;
    this.choices.replaceChildren();
    this.continueHint.hidden = false;
    this.line.textContent = opts.text;
    if (opts.speakerName) {
      this.speaker.hidden = false;
      this.speaker.textContent = opts.speakerName;
      this.portrait.hidden = false;
      this.portrait.textContent = opts.speakerName.slice(0, 1);
      this.portrait.style.background = opts.color;
    } else {
      this.speaker.hidden = true;
      this.portrait.hidden = true;
    }
    this.setSource(opts.sourceId ?? null);
    this.vn.classList.toggle("is-phone", Boolean(opts.phone));
    await this.waitAdvance();
  }

  async showChoices(prompt: string | undefined, labels: string[]): Promise<number> {
    this.vn.hidden = false;
    this.continueHint.hidden = true;
    if (prompt) {
      this.speaker.hidden = true;
      this.portrait.hidden = true;
      this.line.textContent = prompt;
    }
    this.setSource(null);
    this.choices.hidden = false;
    this.choices.replaceChildren();
    const picked = new Promise<number>((resolve) => {
      this.choice = resolve;
    });
    labels.forEach((label, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.choice?.(i);
      });
      this.choices.append(btn);
    });
    const index = await picked;
    this.choice = null;
    this.choices.hidden = true;
    this.choices.replaceChildren();
    this.continueHint.hidden = false;
    return index;
  }

  showEnding(title: string, text: string, kind: string): void {
    this.ending.hidden = false;
    this.ending.dataset.kind = kind;
    this.endingTitle.textContent = title;
    this.endingText.textContent = text;
    this.hideVn();
  }

  hideEnding(): void {
    this.ending.hidden = true;
  }

  get blocking(): boolean {
    return !this.vn.hidden || !this.ending.hidden || !this.sourcePanel.hidden;
  }

  get vnOpen(): boolean {
    return !this.vn.hidden;
  }

  private setSource(id: string | null): void {
    this.currentSource = id;
    this.sourceBtn.disabled = !id;
    this.sourceBtn.title = id ? "查看对应原文" : "这一句没有原文对照";
    if (!id) this.sourcePanel.hidden = true;
  }

  private toggleSource(): void {
    if (!this.currentSource) return;
    const text = this.excerpts.get(this.currentSource);
    if (!text) return;
    this.sourceBody.textContent = text;
    this.sourcePanel.hidden = !this.sourcePanel.hidden;
  }

  private tryAdvance(): void {
    if (this.choice) return;
    this.advance?.();
  }

  private waitAdvance(): Promise<void> {
    return new Promise((resolve) => {
      this.advance = () => {
        this.advance = null;
        resolve();
      };
    });
  }
}
