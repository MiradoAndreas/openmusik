"""Resynthesize isolated beatbox attacks into a seamless percussion loop."""
import numpy as np


def render(audio, rate):
    hop = rate // 100
    frames = audio[:len(audio)//hop*hop].reshape(-1, hop)
    energy = np.sqrt(np.mean(frames**2, axis=1))
    rise = np.diff(energy, prepend=0)
    threshold = max(.002, .07 * rise.max(initial=0), 4 * np.median(abs(rise)))
    hits = []
    for i in np.flatnonzero(rise >= threshold):
        if not hits or i - hits[-1] >= 8:
            hits.append(i)
        elif rise[i] > rise[hits[-1]]:
            hits[-1] = i
    if not hits:
        raise ValueError("No clear hits")

    # Estimate a pulse from repeated attacks, favoring common quarter-note tempos.
    pulse = np.zeros(len(energy))
    pulse[hits] = 1
    smooth = np.convolve(pulse, np.hanning(9), "same")[:len(pulse)]
    lag = max(range(33, 101), key=lambda n: (
        pulse[n:] @ smooth[:-n] + .25 * (pulse[2*n:] @ smooth[:-2*n])
        - .002 * abs(n - 50)))
    beats = 1 + (hits[-1] - hits[0] + 3) // lag
    beats = next((n for n in (1, 2, 4) if beats <= n), ((beats+3)//4)*4)
    loop = np.zeros(beats * lag * hop, dtype=np.float32)
    rng = np.random.default_rng(42)
    t = np.arange(rate//3)/rate
    for i in hits:
        chunk = audio[i*hop:(i+7)*hop]
        power = abs(np.fft.rfft(chunk, n=1024))**2
        hz = np.fft.rfftfreq(1024, 1/rate)
        low = power[hz < 350].sum()/power.sum()
        high = power[hz > 2600].sum()/power.sum()
        noise = rng.standard_normal(len(t))
        if low > .45:
            # Pitch falls quickly after the initial kick transient.
            wave = np.sin(2*np.pi*(52*t + 2.6*(1-np.exp(-52*t))))*np.exp(-14*t)
        elif high > .58:
            wave = .13*np.diff(noise, prepend=0)*np.exp(-40*t)
        else:
            wave = (.42*np.sin(2*np.pi*185*t) + .22*noise)*np.exp(-19*t)
        velocity = np.sqrt(energy[i:i+6].max()/energy.max())
        start = (i-hits[0])*hop
        np.add.at(loop, (start+np.arange(len(t))) % len(loop), wave*velocity)
    loop *= .88 / max(.001, abs(loop).max())
    return loop, round(6000/lag)
