// Read only submitted frames. A hungry transport holds its exact cursor.
class StreamPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunks = [];
    this.position = 0;
    this.play = false;
    this.finished = false;
    this.state = "paused";
    this.cursor = 0;
    this.report = 0;
    this.speed = 1;
    this.bufferSeconds = 0;
    this.live = false;
    this.waiting = false;
    this.filter = new Float32Array(128 * 32);
    this.port.onmessage = ({data}) => {
      if (data.kind === "speed" && Number.isFinite(data.value)) {
        this.speed = Math.max(1, Math.min(3, data.value));
        if (this.speed > 1) this.prepareFilter();
        this.position = Math.floor(this.position);
      }
      if (data.kind === "chunk") this.chunks.push(data);
      if (data.kind === "recording") {
        this.chunks = data.chunks;
        this.cursor = 0;
      }
      if (data.kind === "buffer") {
        this.bufferSeconds = data.seconds;
        if (this.live && data.seconds === Infinity) this.waiting = true;
      }
      if (data.kind === "play") {
        this.play = data.value;
        this.live = !!data.stream;
        this.waiting = this.live;
      }
      if (data.kind === "seek" || data.kind === "release" || data.kind === "end" || data.kind === "reset") {
        this.waiting = this.live = false;
      }
      if (data.kind === "seek") { this.position = data.position; this.cursor = 0; }
      if (data.kind === "end") this.finished = true;
      if (data.kind === "reset") {
        this.chunks = []; this.position = 0; this.cursor = 0; this.finished = false; this.play = false;
        this.state = "paused"; this.port.postMessage({state: "paused", position: 0});
      }
    };
  }
  sample(position, channel) {
    let chunk = this.chunks[this.cursor];
    while (chunk && position >= chunk.end) chunk = this.chunks[++this.cursor];
    if (!chunk) return undefined;
    if (position < chunk.start) return undefined;
    return chunk.samples[(position - chunk.start) * 2 + channel];
  }
  // Windowed sinc phases suppress high frequencies that would fold back
  // into the audible range as the tape speeds up. No allocation in process().
  prepareFilter() {
    const cutoff = 0.94 * Math.min(1, sampleRate / (48000 * this.speed));
    for (let phase = 0; phase < 128; phase++) {
      let total = 0;
      for (let j = 0; j < 32; j++) {
        const x = j - 15 - phase / 128;
        const sinc = x ? Math.sin(Math.PI * cutoff * x) / (Math.PI * x) : cutoff;
        const weight = sinc * (0.5 + 0.5 * Math.cos(Math.PI * x / 16));
        this.filter[phase * 32 + j] = weight;
        total += weight;
      }
      for (let j = 0; j < 32; j++) this.filter[phase * 32 + j] /= total;
    }
  }
  tapeFrame(frame, channels, index) {
    const offset = Math.floor((this.position - frame) * 128) * 32;
    let left = 0, right = 0;
    let k = this.cursor;
    while (k > 0 && this.chunks[k].start > frame - 15) k--;
    for (let j = 0; j < 32; j++) {
      const pos = frame + j - 15;
      if (pos < 0) continue;
      while (k < this.chunks.length && pos >= this.chunks[k].end) k++;
      const chunk = this.chunks[k];
      if (!chunk) break;
      const addr = (pos - chunk.start) * 2;
      const weight = this.filter[offset + j];
      left += chunk.samples[addr] * weight;
      right += chunk.samples[addr + 1] * weight;
    }
    channels[0][index] = left;
    if (channels[1]) channels[1][index] = right;
  }
  process(_inputs, outputs) {
    const channels = outputs[0];
    if (!channels.length) return true;
    const atEnd = this.finished && this.position >= (this.chunks.at(-1)?.end ?? 0);
    let state = this.play ? "buffering" : atEnd ? "ended" : "paused";
    const stride = this.speed * 48000 / sampleRate;
    const end = this.chunks.at(-1)?.end ?? 0;
    // Count listening seconds, so 2x playback needs twice the source audio.
    const ahead = Math.max(0, end - this.position) / (48000 * this.speed);
    if (this.finished || ahead >= this.bufferSeconds) this.waiting = false;
    if (this.play && !this.waiting) {
      for (let i = 0; i < channels[0].length; i++) {
        const frame = Math.floor(this.position);
        const left = this.sample(frame, 0);
        if (left === undefined) {
          state = this.finished ? "ended" : "buffering";
          if (this.finished) this.play = false;
          else this.waiting = this.live;
          break;
        }
        if (this.speed > 1) {
          if (!this.finished && frame + 16 >= end) {
            this.waiting = this.live;
            break;
          }
          this.tapeFrame(frame, channels, i);
        } else {
          for (let c = 0; c < channels.length; c++) channels[c][i] = this.sample(frame, Math.min(c, 1));
        }
        this.position += stride;
        if (this.finished && this.position > end) this.position = end;
        state = "playing";
      }
    }
    if (state !== this.state || ++this.report >= 12) {
      this.port.postMessage({state, position: this.position, ahead, wait:this.waiting ? this.bufferSeconds : 0});
      this.state = state; this.report = 0;
    }
    return true;
  }
}
registerProcessor("ace-stream-player", StreamPlayer);
