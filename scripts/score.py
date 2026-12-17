"""Render the five original cues for 只有你听到. Requires fluidsynth, FluidR3 GM and ffmpeg."""
from random import Random
from struct import pack
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import sys

def vlq(number):
    result = [number & 127]
    while number > 127:
        number >>= 7
        result.insert(0, 128 | (number & 127))
    return bytes(result)

# Open voicings. A 6/8 phrase, durations in eighth notes.
chords = {
 'D': (38,45,52,54,61), 'G': (31,43,50,59,66), 'A': (33,45,52,59,61),
 'B': (35,42,50,54,61), 'E': (40,47,54,55,62), 'F': (30,42,49,57,64),
 'C': (36,43,52,59,62), 'S': (33,40,50,55,62),
}
# '-' = breath, '_' = sustain
phrases = {
 'a': ['--ae_f','d__-ab','c_ba_f','e____-','-def_a','b__af_','e__d_e','a,____-'],
 'b': ['--ab_d+','c+_ba__','f_e_d_','e___--','-eaf_e','d__a,__','b,_c_d_','e___--'],
 'c': ['a__-fa','b__-ab','d+_c+_b_','a___fe','f__-de','a__fe_','d__e_f','e____-'],
 'd': ['--f__-','---e_d','---c__','_-----','-b,___-','--d_c_','b,___--','------'],
 'e': ['f_e_d_','-a,_b,__','c___d_','e___--','---f_e','d__-a,_','b,____-','------'],
 'f': ['-d_efa','b___d+_','c+_a_f_','e___--','-f_ed_','-b,_a,__','d__e__','d____-'],
}
cues = [
 ('first',118,'GAFBGESADGFACESAGEFBGASD','abf'),
 ('near',148,'DGFBGEASGAFBGEASDGFBGASD','caf'),
 ('sky',130,'BGDAEFGABGDAEFGSDGFBGEAS','bca'),
 ('late',100,'BFGDEBESBAGFECESBFGDEBES','ded'),
 ('tape',114,'DGFBGESAGAFBGEASDGFBGASD','fac'),
]
def render(name, tempo, progression, form, folder):
    rng = Random(445)
    slow = name == 'late'
    events = []
    for i, program in enumerate([0, 49, 10, 46, 42]):
        events.append((0,bytes([192+i,program])))
        events.append((0,bytes([176+i,10,[62,64,82,40,54][i]])))
    def note(i, t, length, pitch, vel):
        start = int(240*(t+.18+rng.uniform(-.026,.026)))
        events.append((start,bytes([144+i,pitch,vel+rng.randint(-3,3)])))
        events.append((start+int(240*length),bytes([128+i,pitch,0])))
    bars = sum((phrases[k] for k in form),[])
    assert len(bars)==len(progression)
    for n,(bar,root) in enumerate(zip(bars,progression)):
        t = n * 6
        v = chords[root]
        bpm = tempo * (0.91 if n%8==7 else 1.0) * (0.82 if n==len(bars)-1 else 1)
        events.append((240*t,b'\xffQ\x03'+int(120000000/bpm).to_bytes(3,'big')))
        # Piano left hand, with rests in the hospital cue
        for j,k in enumerate(([0,1,2,4,3,2],[0,1,3,2,4,3],[0,2,3,1,2,4])[n%3]):
            if n==23 and j>2 or slow and j not in [0,2,4] or name=='first' and n<8 and j>3: continue
            note(3 if name=='near' and n<16 else 0,t+j, min(3.85,5.88-j),v[k],42-j*2 if not slow else 32)
        if n>=8 or slow or name=='sky':
            for k in (0,2,3):
                note(1,t,5.94,v[k]+(12 if k==0 else 0),24 if slow else 31)
        if name in ['tape','sky'] and n>=8:
            note(4,t+.06,5.8,v[0]+12,33)
        if name=='near' and n>=8:
            for j in [1.5,4.5]:
                note(0,t+j,.7,v[2],38)
                note(0,t+j+.06,.7,v[3],34)
        j=0
        for ix,s in enumerate(bar):
            if s in '+,': continue
            if s not in '-_':
                rest=bar[ix+1:]
                pitch=dict(d=74,e=76,f=78,g=79,a=81,b=83,c=73)[s]
                if rest.startswith(','): pitch-=12
                if rest.startswith('+'): pitch+=12
                rest=rest.lstrip('+,')
                dur=1+len(rest)-len(rest.lstrip('_'))
                lead=2 if name=='tape' and n<8 else 0
                note(lead,t+j+.044,dur+.15,pitch-(12 if slow else 0), (48 if slow else 59)+(3 if j%3==0 else -3))
                if name in ['first','tape','near'] and 16<=n<23 and j in [0,3]:
                    note(2,t+j+.1,1.7,pitch,29)
            j+=1
        assert j==6,bar
    data=bytearray()
    last=0
    for time,event in sorted(events):
        data+=vlq(time-last)+event
        last=time
    data+=vlq(720)+b'\xff\x2f\x00'
    mid=folder/'track.mid'
    wav=folder/'track.wav'
    mid.write_bytes(b'MThd'+pack('>IHHH',6,0,1,480)+b'MTrk'+pack('>I',len(data))+data)
    run(['fluidsynth','-ni','-q','-F',wav,'-g','.9','-o','synth.reverb.room-size=0.77',
        '-o','synth.reverb.damp=0.48','-o','synth.reverb.level=0.46',
        sys.argv[1] if len(sys.argv)>1 else '/usr/share/soundfonts/FluidR3_GM.sf2',mid],check=True)
    run(['ffmpeg','-loglevel','error','-y','-i',wav,'-af',
        'highpass=f=42,lowpass=f=10500,loudnorm=I=-20:LRA=10:TP=-2','-ar','44100','-codec:a','libmp3lame','-b:a','128k',
        f'public/winter/{name}.mp3'],check=True)

with TemporaryDirectory() as tmp:
    for cue in cues: render(*cue,Path(tmp))
