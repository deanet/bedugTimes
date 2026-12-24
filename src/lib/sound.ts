export type AudioMode = 'adzanDefault' | 'system' | 'custom' | 'mute';
export type FajrAudioMode = 'defaultFajr' | 'custom' | 'followRegular' | 'mute';
export type TarhimMode = 'off' | 'defaultTarhim' | 'custom';
export type MacSystemSound = 'Glass' | 'Ping' | 'Hero' | 'Purr' | 'Sosumi';

export const ADZAN_REGULAR_URL = '/assets/aistudio/adzan-mesir-3_39e41cdb.mp3';
export const ADZAN_FAJR_URL = '/assets/aistudio/fajr_128_44_106a7b2c.mp3';
export const SHOLAWAT_TARHIM_URL = '/audio/sholawat-tarhim.mp3';

class PreviewSoundController {
  private audioCtx: AudioContext | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private activeTimeout: number | null = null;

  stop(): void {
    if (this.activeTimeout !== null) {
      window.clearTimeout(this.activeTimeout);
      this.activeTimeout = null;
    }
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
      this.activeAudio = null;
    }
    if (this.audioCtx) {
      try {
        this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
  }

  playSystemSound(soundName: MacSystemSound, onEnd?: () => void): void {
    this.stop();
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) {
      onEnd?.();
      return;
    }
    const ctx = new AudioContextCtor();
    this.audioCtx = ctx;
    const now = ctx.currentTime;

    const presets: Record<
      MacSystemSound,
      Array<{ freq: number; start: number; dur: number; type: OscillatorType }>
    > = {
      Glass: [
        { freq: 880, start: 0, dur: 0.45, type: 'sine' },
        { freq: 1318.5, start: 0.14, dur: 0.7, type: 'sine' },
      ],
      Ping: [{ freq: 1046.5, start: 0, dur: 0.55, type: 'sine' }],
      Hero: [
        { freq: 523.25, start: 0, dur: 0.25, type: 'triangle' },
        { freq: 659.25, start: 0.22, dur: 0.25, type: 'triangle' },
        { freq: 783.99, start: 0.44, dur: 0.65, type: 'sine' },
      ],
      Purr: [
        { freq: 440, start: 0, dur: 0.35, type: 'sine' },
        { freq: 554.37, start: 0.32, dur: 0.55, type: 'sine' },
      ],
      Sosumi: [
        { freq: 698.46, start: 0, dur: 0.2, type: 'triangle' },
        { freq: 987.77, start: 0.18, dur: 0.45, type: 'sine' },
      ],
    };

    const notes = presets[soundName] ?? presets.Glass;
    let maxEnd = 0;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + note.start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.02);
      maxEnd = Math.max(maxEnd, note.start + note.dur);
    }

    this.activeTimeout = window.setTimeout(() => {
      this.stop();
      onEnd?.();
    }, Math.ceil((maxEnd + 0.1) * 1000));
  }

  playAudioUrl(audioUrl: string, onEnd?: () => void): void {
    this.stop();
    const audio = new Audio(audioUrl);
    this.activeAudio = audio;
    audio.onended = () => {
      this.activeAudio = null;
      onEnd?.();
    };
    audio.onerror = () => {
      this.activeAudio = null;
      onEnd?.();
    };
    audio.play().catch(() => {
      this.activeAudio = null;
      onEnd?.();
    });
  }

  playCustomUrl(objectUrl: string, onEnd?: () => void): void {
    this.playAudioUrl(objectUrl, onEnd);
  }
}

export const soundController = new PreviewSoundController();
