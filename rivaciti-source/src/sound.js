export class Sound {
  enabled = true;
  start() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.connect(this.context.destination);
      this.engine = this.context.createOscillator();
      this.engine.type = 'sawtooth';
      this.motor = this.context.createGain();
      this.motor.gain.value = 0;
      const filter = this.context.createBiquadFilter();
      filter.frequency.value = 185;
      this.engine.connect(filter).connect(this.motor).connect(this.master);
      this.engine.start();
    }
    this.master.gain.value = this.enabled ? 0.48 : 0;
    this.context.resume();
  }
  drive(active, speed, throttle) {
    if (!this.context) return;
    const time = this.context.currentTime;
    this.engine.frequency.setTargetAtTime(27 + speed * 1.6 + throttle * 11, time, 0.13);
    this.motor.gain.setTargetAtTime(active ? 0.10 : 0, time, 0.08);
  }
  shot() {
    if (!this.context) return;
    const c = this.context, time = c.currentTime;
    const data = c.createBuffer(1, Math.floor(c.sampleRate * 0.15), c.sampleRate);
    const samples = data.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = data;
    gain.gain.setValueAtTime(0.85,time);
    gain.gain.exponentialRampToValueAtTime(0.001,time + 0.15);
    src.connect(gain).connect(this.master);
    src.onended = () => {src.disconnect(); gain.disconnect();};
    src.start();
  }
}
