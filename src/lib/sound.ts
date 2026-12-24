export type AudioMode = 'adzanDefault' | 'custom' | 'mute';
export type FajrAudioMode = 'defaultFajr' | 'custom' | 'mute';
export type TarhimMode = 'off' | 'defaultTarhim' | 'custom';

export const ADZAN_REGULAR_URL = '/assets/aistudio/adzan-mesir-3_39e41cdb.mp3';
export const ADZAN_FAJR_URL = '/assets/aistudio/fajr_128_44_106a7b2c.mp3';
export const SHOLAWAT_TARHIM_URL = '/audio/sholawat-tarhim.mp3';

class PreviewSoundController {
  private activeAudio: HTMLAudioElement | null = null;

  stop(): void {
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
      this.activeAudio = null;
    }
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
