"""Estimate tempo/key and optionally render a new electric-piano arrangement."""
import json
import subprocess
import sys
import numpy as np

rate = 12000
raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", sys.argv[2], "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"])
audio = np.frombuffer(raw, dtype="<f4")
if sys.argv[1] == "drums":
    from drums import render
    loop, bpm = render(audio, rate)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(rate),
                    "-ac", "1", "-i", "-", "-ar", "48000", "-ac", "2",
                    "-b:a", "320k", "cover.mp3"], input=loop.tobytes(), check=True)
    print(json.dumps({"tempo": bpm, "seconds": len(loop)/rate}))
    sys.exit()
frames = audio[:len(audio)//120*120].reshape(-1,120)
energy = np.sqrt((frames**2).mean(1))
onsets = np.maximum(0, np.diff(energy))
lags = range(33,101)
lag = max(lags, key=lambda n: onsets[n:] @ onsets[:-n])
tempo = round(6000/lag)
chroma = np.zeros(12)
step = int(rate*lag/200)
freq = np.fft.rfftfreq(step,1/rate)
bins = np.where((freq>=85)&(freq<=1100))[0]
midi = np.rint(69+12*np.log2(freq[bins]/440)).astype(int)
cover = np.zeros(len(audio),dtype=np.float32)
t = np.arange(step)/rate
envelope = np.minimum(1,t*120)*np.minimum(1,(step/rate-t)*70)*np.exp(-5*t)
for offset in range(0,len(audio)-step+1,step):
    spectrum = np.abs(np.fft.rfft(audio[offset:offset+step]*np.hanning(step)))[bins]
    chroma += np.bincount(midi%12,weights=spectrum,minlength=12)
    if sys.argv[1]=="cover":
        for gain in [1,.5,.28]:
            index = spectrum.argmax()
            hz = 440*2**((midi[index]-69)/12)
            phase = 2*np.pi*hz*t
            wave = np.sin(phase+.8*np.sin(2*phase))+.2*np.sin(phase*3)
            cover[offset:offset+step] += wave*envelope*gain*min(.35,spectrum[index]/step*5)
            spectrum[np.abs(midi-midi[index])<=1]=0
major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]
minor=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
notes="C C# D D# E F F# G G# A A# B".split()
_,key=max((float(chroma @ np.roll(profile,i)),note+" "+kind) for profile,kind in [(major,"major"),(minor,"minor")] for i,note in enumerate(notes))
if sys.argv[1]=="cover":
    subprocess.run(["ffmpeg","-loglevel","error","-f","f32le","-ar",str(rate),"-ac","1","-i","-","-ar","48000","-ac","2","-b:a","320k","cover.mp3"],input=cover.tobytes(),check=True)
peaks = [float(window.max(initial=0)) for window in np.array_split(energy, 150)]
print(json.dumps({"tempo":tempo,"key":key,"peaks":[round(100*v/max(1e-6,max(peaks))) for v in peaks]}))
