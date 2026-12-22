"""Builds world.nes, a test cartridge that copies two things a real world map does (written for Jane's tests, not a commercial game):
  WALK   tap a direction and the player walks to the next cell by himself, 1 pixel a frame for 16 frames; buttons are ignored while walking.
  ENTER  standing on the level panel L, press A: the screen goes black for 48 frames, then the player is inside the level
         (the lower half of the maze, which no walk reaches: the gate never opens) and the backdrop colour changes.
RAM (ground truth for the TEST only): $00 x, $01 y (cell), $08 entered (1 = inside the level).
usage: python3 make_world.py out.nes
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import make_maze as M
M.PITS = []   # no pits on the world map
from asm6502 import rom

LEVEL = (11, 3)    # the level panel, upper half
INSIDE = (1, 9)    # where entering puts you
SRC = r"""
px=$00
py=$01
spx=$02
spy=$03
pad=$04
walk=$05
dir=$06
trans=$07
entered=$08
frame=$09
nx=$0A
tmp=$0B
row=$0C
col=$0D
half=$0E
ny=$0F
stage=$10
wx=$15
wdir=$16
ilo=$11
ihi=$12
opad=$13
new=$14
.org $C000
reset:
 sei
 cld
 ldx #$FF
 txs
 lda #0
 sta $2000
 sta $2001
vb1: bit $2002
 bpl vb1
vb2: bit $2002
 bpl vb2
 lda #$3F
 sta $2006
 lda #$00
 sta $2006
 ldx #0
pal: lda palette,x
 sta $2007
 inx
 cpx #32
 bne pal
 lda #$20
 sta $2006
 lda #$20
 sta $2006
 lda #0
 sta row
rowl: lda #0
 sta half
halfl: lda #0
 sta col
coll: lda row
 asl a
 sta tmp
 lda col
 lsr a
 lsr a
 lsr a
 clc
 adc tmp
 tax
 lda maze,x
 sta tmp
 lda col
 and #7
 tax
 lda bits,x
 and tmp
 beq open
 lda #1
 bne put
open: lda #0
put: sta $2007
 sta $2007
 inc col
 lda col
 cmp #16
 bne coll
 inc half
 lda half
 cmp #2
 bne halfl
 inc row
 lda row
 cmp #14
 bne rowl
 DRAW
 INTRONT
 lda #SX
 sta px
 asl a
 asl a
 asl a
 asl a
 sta spx
 lda #SY
 sta py
 asl a
 asl a
 asl a
 asl a
 sta spy
 lda #0
 sta walk
 sta trans
 sta entered
 sta frame
 sta ilo
 sta ihi
 sta opad
 lda #STAGE0
 sta stage
 WALKINIT
 ldx #0
 lda #$F8
hide: sta $0200,x
 inx
 bne hide
 lda #0
 sta $2005
 sta $2005
 lda #$80
 sta $2000
 lda #$1E
 sta $2001
idle: jmp idle

nmi:
 pha
 txa
 pha
 tya
 pha
 lda trans
 beq notrans
 dec trans
 bne sprite
 ; the blackout is over: inside the level
 lda #IX
 sta px
 asl a
 asl a
 asl a
 asl a
 sta spx
 lda #IY
 sta py
 asl a
 asl a
 asl a
 asl a
 sta spy
 lda #1
 sta entered
 lda #$3F
 sta $2006
 lda #$00
 sta $2006
 lda #$21
 sta $2007
 lda #$1E
 sta $2001
notrans:
sprite:
 INTROVIS
 ALIVEBG
 lda spy
 clc
 adc #19
 sta $0200
 lda #1
 ALIVESPR
 sta $0201
 lda #0
 sta $0202
 lda spx
 clc
 adc #4
 sta $0203
 WALKER
 lda #$02
 sta $4014
 lda #0
 sta $2005
 sta $2005
 NTSEL
 sta $2000
 lda #1
 sta $4016
 lda #0
 sta $4016
 ldx #8
rd: lda $4016
 lsr a
 rol pad
 dex
 bne rd
 inc frame
 INTROGATE
 lda trans
 beq live
 jmp done
live:
 lda walk
 beq stand
 dec walk
 lda dir
 bne d1
 dec spy
 jmp moved
d1: cmp #1
 bne d2
 inc spy
 jmp moved
d2: cmp #2
 bne d3
 dec spx
 jmp moved
d3: inc spx
moved:
 lda walk
 beq arrive
 jmp done
arrive:
 lda spx
 lsr a
 lsr a
 lsr a
 lsr a
 sta px
 lda spy
 lsr a
 lsr a
 lsr a
 lsr a
 sta py
 jmp done
stand:
 lda pad
 and #$80
 beq noa
 lda px
 cmp #LX
 bne noa
 lda py
 cmp #LY
 bne noa
 lda #48
 sta trans
 lda #0
 sta $2001
 jmp done
noa:
 lda px
 sta nx
 lda py
 sta ny
 lda pad
 and #$08
 beq nu
 dec ny
 lda #0
 jmp chk
nu: lda pad
 and #$04
 beq nd
 inc ny
 lda #1
 jmp chk
nd: lda pad
 and #$02
 beq nl
 dec nx
 lda #2
 jmp chk
nl: lda pad
 and #$01
 bne nr
 jmp done
nr: inc nx
 lda #3
chk:
 sta dir
 lda nx
 cmp #GX
 bne notg
 lda ny
 cmp #GY
 bne notg
 jmp done
notg:
 lda ny
 asl a
 sta tmp
 lda nx
 lsr a
 lsr a
 lsr a
 clc
 adc tmp
 tax
 lda maze,x
 sta tmp
 lda nx
 and #7
 tax
 lda bits,x
 and tmp
 bne done
 lda #16
 sta walk
done:
 pla
 tay
 pla
 tax
 pla
irq: rti

bits: .byte $80,$40,$20,$10,$08,$04,$02,$01
palette: .byte $0F,$00,$2A,$16, $0F,$00,$2A,$16, $0F,$00,$2A,$16, $0F,$00,$2A,$16
 .byte $0F,$27,$27,$27, $0F,$27,$27,$27, $0F,$27,$27,$27, $0F,$27,$27,$27
maze: .byte MAZEBYTES
.org $FFFA
 .word nmi, reset, irq
"""

def tile(cell, t):
    out = ''
    for k in (0, 32):
        a = M.nt_addr(*cell) + k
        out += f' lda #${a >> 8:02X}\n sta $2006\n lda #${a & 255:02X}\n sta $2006\n lda #{t}\n sta $2007\n sta $2007\n'
    return out

# --alive (v2.9): what SMB3's map does that the plain cart doesn't. Things move when nobody presses anything:
#   the player's sprite swaps between two shapes every 8 frames while he stands (SMB3's map Mario bobs), and
#   the top row of the map swaps between two tile shapes every 16 frames (SMB3 animates its map bushes and water by swapping tile banks).
ALIVE_BG = ''' lda frame
 and #$10
 lsr a
 lsr a
 lsr a
 lsr a
 clc
 adc #4
 tay
 lda #$20
 sta $2006
 lda #$20
 sta $2006
 ldx #32
abg: sty $2007
 dex
 bne abg
'''
ALIVE_SPR = ''' lda frame
 and #$08
 beq aspr
 lda #6
 bne aspr2
aspr: lda #1
aspr2:
'''
# --intro (v2.9): SMB3's opening. A long intro plays by itself (about 30 s: a sprite crosses the screen, the backdrop colour
# drifts, nothing repeats); a NEW press of START skips it. Then a still title screen (blue, no player) waits for a new press of START.
# Only then the map. Stage is in RAM $10 (0 intro, 1 title, 2 map), read by the TEST only.
INTRO_GATE = ''' lda pad
 eor opad
 and pad
 sta new
 lda pad
 sta opad
 lda stage
 cmp #2
 bcs ingame
 lda new
 and #$10
 beq nostart
 lda stage
 bne tomap
 lda #1
 sta stage
 lda #$E8
 sta spy
 jmp done
tomap: lda #3
 sta stage
 lda px
 asl a
 asl a
 asl a
 asl a
 sta spx
 lda py
 asl a
 asl a
 asl a
 asl a
 sta spy
 jmp done
nostart: lda stage
 bne jd
 inc ilo
 bne nohi
 inc ihi
nohi: lda ilo
 sta spx
 lda ihi
 asl a
 asl a
 asl a
 asl a
 asl a
 clc
 adc #24
 sta spy
 lda ihi
 cmp #7
 bne jd
 lda #1
 sta stage
 lda #$E8
 sta spy
jd: jmp done
ingame:
'''
INTRO_VIS = ''' lda stage
 cmp #2
 beq ivdone
 lda #$3F
 sta $2006
 lda #$00
 sta $2006
 lda stage
 cmp #3
 bne iv1
 lda #$0F
 sta $2007
 lda #2
 sta stage
 jmp ivdone
iv1: cmp #1
 bne iv0
 lda #$12
 sta $2007
 jmp ivdone
iv0: lda ilo
 lsr a
 lsr a
 lsr a
 lsr a
 ora #$10
 sta $2007
ivdone:
'''
# the intro and title are drawn on another screen (nametable 2; the cart mirrors horizontally, so nametable 1 IS the map, a stage of stripes), as SMB3's intro and title look nothing like its map
INTRO_NT = ''' lda #$28
 sta $2006
 lda #$00
 sta $2006
 ldy #0
ntr: ldx #32
 tya
 and #2
 beq ntz
 lda #2
 bne ntw
ntz: lda #1
ntw:
ntc: sta $2007
 dex
 bne ntc
 iny
 cpy #30
 bne ntr
'''
NT_SEL = ''' lda stage
 cmp #2
 bcs ntm
 lda #$82
 bne nts
ntm: lda #$80
nts:
'''
# --walker (v3.3): a second sprite that walks by itself along the bottom-left corridor, x 32..128 and back, 1 px a frame
# (OAM entry 1). Something that moves on its own, for testing movers, d/dt, and what Jane reads from the sprite table.
WALK_INIT = ''' lda #32
 sta wx
 lda #1
 sta wdir
'''
WALKER = ''' lda wdir
 beq wl
 inc wx
 lda wx
 cmp #128
 bne wdone
 lda #0
 sta wdir
 beq wdone
wl: dec wx
 lda wx
 cmp #32
 bne wdone
 lda #1
 sta wdir
wdone: lda #131
 sta $0204
 lda #7
 sta $0205
 lda #0
 sta $0206
 lda wx
 sta $0207
'''
def build(path, alive=False, intro=False, walker=False, scroll=False, menu=False):
    src = SRC.replace('MAZEBYTES', ','.join(f'${b:02X}' for b in M.maze_bytes()))
    src = src.replace(' DRAW\n', tile(LEVEL, 2) + tile(M.GATE, 3))
    src = src.replace(' WALKINIT\n', WALK_INIT if walker else '').replace(' WALKER\n', WALKER if walker else '')
    src = src.replace(' INTRONT\n', INTRO_NT if intro else '').replace(' NTSEL\n', NT_SEL if intro else ' lda #$80\n')
    src = src.replace(' INTROGATE\n', INTRO_GATE if intro else '').replace(' INTROVIS\n', INTRO_VIS if intro else '')
    src = src.replace(' ALIVEBG\n', ALIVE_BG if alive else '').replace(' ALIVESPR\n', ALIVE_SPR if alive else '')
    head = ''.join(f'{k}={v}\n' for k, v in dict(SX=M.START[0], SY=M.START[1], LX=LEVEL[0], LY=LEVEL[1], IX=INSIDE[0], IY=INSIDE[1], GX=M.GATE[0], GY=M.GATE[1]).items()) + f'STAGE0={0 if intro else 2}\n'
    t0 = bytes(16); t1 = bytes([0xFF] * 8 + [0] * 8); t2 = bytes([0xAA, 0x55] * 4 + [0xFF] * 8); t3 = bytes([0xCC] * 8 + [0xCC] * 8)
    t4 = bytes([0xF0, 0xF0, 0x0F, 0x0F] * 2 + [0x3C] * 8); t5 = bytes([0x0F, 0x0F, 0xF0, 0xF0] * 2 + [0xC3] * 8)   # two bush shapes
    t6 = bytes([0x3C, 0x7E, 0xFF, 0xFF, 0xFF, 0xFF, 0x7E, 0x3C] + [0] * 8)                                    # the player's second shape
    t7 = bytes([0x18, 0x3C, 0x7E, 0xFF, 0xFF, 0x7E, 0x3C, 0x18] + [0] * 8)                                    # the walker: a diamond, its own tile (v3.4)
    # --menu (v3.16.1, after the user's SMB3 report): the title screen gets a MENU CURSOR (her sprite at x 80, y 100 or 124, like 1P/2P).
    # SELECT flips it (AMBER: what I believe SMB3 does); START begins the game. On SMB3 she took such a cursor for herself and never left the title.
    if menu:
        old=" lda #1\n sta stage\n lda #$E8\n sta spy\n"
        assert src.count(old)==2, 'title entry not found'
        src=src.replace(old," lda #1\n sta stage\n lda #100\n sta spy\n lda #80\n sta spx\n")
        old="nostart: lda stage\n bne jd\n"
        assert old in src, 'nostart not found'
        src=src.replace(old,"nostart: lda stage\n beq introrun\n cmp #1\n bne jd\n lda new\n and #$20\n beq jd\n lda spy\n eor #$18\n sta spy\n jmp done\nintrorun:\n",1)
    # --scroll (v3.16): the camera follows her: each frame the NMI writes her pixel x ($02) as the horizontal scroll. A positive control
    # for the scroll probe (the plain cart writes 0 every frame: the known-bad)
    if scroll:
        old=" lda #$02\n sta $4014\n lda #0\n sta $2005\n sta $2005\n"
        assert old in src, 'nmi scroll writes not found'
        src=src.replace(old," lda #$02\n sta $4014\n lda $02\n sta $2005\n lda #0\n sta $2005\n",1)
    data, _ = rom(head + src, M.ops(), t0 + t1 + t2 + t3 + t4 + t5 + t6 + t7)
    open(path, 'wb').write(data)

if __name__ == '__main__':
    build(next((a for a in sys.argv[1:] if not a.startswith('--')), 'world.nes'), alive='--alive' in sys.argv, intro='--intro' in sys.argv, walker='--walker' in sys.argv, scroll='--scroll' in sys.argv, menu='--menu' in sys.argv)
    up = M.reach(False); print(f'level panel at {LEVEL} reachable: {LEVEL in up}; walking reaches {len(up)} cells; inside the level: {len(M.reach(True) - up)} cells, only by entering')
