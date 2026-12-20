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
 lda spy
 clc
 adc #19
 sta $0200
 lda #1
 sta $0201
 lda #0
 sta $0202
 lda spx
 clc
 adc #4
 sta $0203
 lda #$02
 sta $4014
 lda #0
 sta $2005
 sta $2005
 lda #$80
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

def build(path):
    src = SRC.replace('MAZEBYTES', ','.join(f'${b:02X}' for b in M.maze_bytes()))
    src = src.replace(' DRAW\n', tile(LEVEL, 2) + tile(M.GATE, 3))
    head = ''.join(f'{k}={v}\n' for k, v in dict(SX=M.START[0], SY=M.START[1], LX=LEVEL[0], LY=LEVEL[1], IX=INSIDE[0], IY=INSIDE[1], GX=M.GATE[0], GY=M.GATE[1]).items())
    t0 = bytes(16); t1 = bytes([0xFF] * 8 + [0] * 8); t2 = bytes([0xAA, 0x55] * 4 + [0xFF] * 8); t3 = bytes([0xCC] * 8 + [0xCC] * 8)
    data, _ = rom(head + src, M.ops(), t0 + t1 + t2 + t3)
    open(path, 'wb').write(data)

if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'world.nes')
    up = M.reach(False); print(f'level panel at {LEVEL} reachable: {LEVEL in up}; walking reaches {len(up)} cells; inside the level: {len(M.reach(True) - up)} cells, only by entering')
