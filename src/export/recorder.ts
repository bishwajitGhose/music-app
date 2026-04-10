/**
 * Audio recorder — captures the live session output as a WebM audio file
 * using the browser's MediaRecorder API connected to Tone.js's AudioContext.
 *
 * How it works:
 *  1. A MediaStreamDestination is created from Tone.js's AudioContext.
 *  2. The Tone.js master Destination node is connected to it (alongside its
 *     normal speakers output) so both playback and recording receive the mix.
 *  3. MediaRecorder records the stream into WebM/Ogg chunks.
 *  4. On stop, chunks are assembled into a Blob and a download is triggered.
 *
 * Note on WAV export:
 *   True offline WAV render (OfflineAudioContext) requires re-running the
 *   entire generative graph deterministically — possible with the seed system
 *   but complex. The MediaRecorder approach captures real-time playback which
 *   is always accurate and requires no duplicate graph.
 *   The file is saved as .webm (audio). All major browsers and audio players
 *   (VLC, ffmpeg) can convert this to WAV/MP3.
 *
 * For a future WAV export:
 *   Use `ffmpeg -i session.webm session.wav` or open in Audacity/daw.
 */

import * as Tone from 'tone';

export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private sourceNode: AudioNode | null = null;

  /** Returns the MIME type the browser will use for recording. */
  static getSupportedMime(): string {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/ogg',
    ];
    for (const t of types) {
      if (MediaRecorder.isTypeSupported(t)) return t;
    }
    return '';
  }

  /**
   * Start recording. Connects a tee from the Tone.js destination to a
   * MediaStreamDestination so we capture exactly what the user hears.
   */
  start(): void {
    if (this.mediaRecorder?.state === 'recording') return;

    const ctx = Tone.getContext().rawContext as AudioContext;
    this.streamDest = ctx.createMediaStreamDestination();

    // Tap the Tone.js master output into our recording destination
    // Tone.getDestination().output is the final gain node before speakers
    const toneOutput = Tone.getDestination().output as unknown as AudioNode;
    toneOutput.connect(this.streamDest);
    this.sourceNode = toneOutput;

    const mime = AudioRecorder.getSupportedMime();
    const opts: MediaRecorderOptions = mime ? { mimeType: mime } : {};
    this.mediaRecorder = new MediaRecorder(this.streamDest.stream, opts);
    this.chunks = [];

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };

    this.mediaRecorder.start(250); // collect chunks every 250 ms
  }

  /**
   * Stop recording and trigger a download of the recorded audio.
   * Returns a promise that resolves with the Blob once saved.
   */
  stop(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') {
        reject(new Error('Not recording'));
        return;
      }

      this.mediaRecorder.onstop = () => {
        // Disconnect tee from master output
        if (this.sourceNode && this.streamDest) {
          try {
            (this.sourceNode as AudioNode).disconnect(this.streamDest);
          } catch {
            // ignore if already disconnected
          }
        }

        const mime = this.mediaRecorder?.mimeType ?? 'audio/webm';
        const blob = new Blob(this.chunks, { type: mime });

        // Trigger browser download
        const ext = mime.includes('ogg') ? 'ogg' : 'webm';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `focus-session-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);

        this.chunks = [];
        this.mediaRecorder = null;
        this.streamDest = null;
        this.sourceNode = null;
        resolve(blob);
      };

      this.mediaRecorder.stop();
    });
  }

  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }
}
