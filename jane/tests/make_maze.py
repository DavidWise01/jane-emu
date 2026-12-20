"""Builds maze.nes, a test cartridge written for Jane's navigation tests (not a commercial game).
A 16x14 maze drawn on screen; the player is one sprite. Hold a direction: one cell per 8 frames.
Standing on the key K and pressing A opens the gate G; the lower half is reachable only through it.
Ten pits (drawn as bars) send the player back to the start, as dying does in most games; the gate stays open.
RAM (ground truth for the TEST only, the agent never reads it): $00 x, $01 y, $08 gate (1 = open), $0F deaths.
usage: python3 make_maze.py out.nes [--animate] [--title]   -> prints the maze and reachable-cell counts
"""
import json, os, subprocess, sys
from collections import deque
sys.path.insert(0, os.path.dirname(__file__))
from asm6502 import rom

MAZE = [
    "################",
    "#.....#........#",
    "#.###.#.######.#",
    "#.#...#.#....#.#",
    "#.#.###.#.##.#.#",
    "#.#.....#..#...#",
    "#.#######.####.#",
    "#K.......#.....#",
    "##########G#####",
    "#..............#",
    "#.############.#",
    "#.#....#.....#.#",
    "#...##...###...#",
    "################",
]
START, KEY, GATE = (1, 1), (1, 7), (10, 8)
PITS_N = 10   # pits send the player back to the start, as dying does in most games

def _open(gate_open=True, block=()):
    return {(x, y) for y, r in enumerate(MAZE) for x, c in enumerate(r) if c != '#' and (gate_open or (x, y) != GATE) and (x, y) not in block}

def _reach(cells):
    seen = {START}; q = deque([START])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            c = (x + dx, y + dy)
            if c in cells and c not in seen: seen.add(c); q.append(c)
    return seen

def pits():
    """Chosen by a fixed rule before any agent ran: walk the open cells in reading order; a cell is a candidate if making it a pit
    (with the pits already taken) costs no other cell its route from the start, gate open or closed. Take every candidate, up to PITS_N."""
    out = []; k = 0
    for y, r in enumerate(MAZE):
        for x, c in enumerate(r):
            p = (x, y)
            if c == '#' or p in (START, KEY, GATE) or len(out) >= PITS_N: continue
            if all(_reach(_open(g, out + [p])) == _reach(_open(g, out)) - {p} for g in (False, True)):
                k += 1
                out.append(p)
    return out

def reach(gate_open):
    seen = {START}; q = deque([START])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if MAZE[ny][nx] == '#' or ((nx, ny) == GATE and not gate_open) or (nx, ny) in seen or (nx, ny) in PITS: continue
            seen.add((nx, ny)); q.append((nx, ny))
    return seen

def ops():
    core = os.path.join(os.path.dirname(__file__), '..', 'src', 'core.js')
    js = ("const {OPS,OPNAME}=require(%s);const o={};for(let i=0;i<256;i++)if(OPS[i])o[OPNAME[i]+' '+OPS[i][1]]=i;"
          "console.log(JSON.stringify(o))") % json.dumps(os.path.abspath(core))
    return json.loads(subprocess.check_output(['node', '-e', js]))

def pit_bytes():
    b = []
    for y, row in enumerate(MAZE):
        bits = ''.join('1' if (x, y) in PITS else '0' for x in range(16))
        b += [int(bits[:8], 2), int(bits[8:], 2)]
    return b

def maze_bytes():
    b = []
    for row in MAZE:
        bits = ''.join('1' if c == '#' else '0' for c in row)
        b += [int(bits[:8], 2), int(bits[8:], 2)]
    return b

def nt_addr(cx, cy):  # top-left tile of a cell; maze rows start at tile row 1
    return 0x2000 + (cy * 2 + 1) * 32 + cx * 2

SRC = r"""
px=$00
py=$01
pad=$02
nx=$06
ny=$07
gate=$08
frame=$09
drawn=$0A
tmp=$0B
row=$0C
col=$0D
half=$0E
deaths=$0F
started=$10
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
 ; palettes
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
 ; nametable: 28 tile rows from $2020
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
 ; key and gate tiles
 lda #>KEYA
 sta $2006
 lda #<KEYA
 sta $2006
 lda #2
 sta $2007
 sta $2007
 lda #>GATEA
 sta $2006
 lda #<GATEA
 sta $2006
 lda #3
 sta $2007
 sta $2007
 lda #>GATEB
 sta $2006
 lda #<GATEB
 sta $2006
 lda #3
 sta $2007
 sta $2007
 PITDRAW
 ; state
 lda #SX
 sta px
 lda #SY
 sta py
 lda #0
 sta gate
 sta drawn
 sta frame
 ; hide all sprites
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
 ; gate drawing, once
 lda gate
 beq nogd
 lda drawn
 bne nogd
 lda #>GATEA
 sta $2006
 lda #<GATEA
 sta $2006
 lda #0
 sta $2007
 sta $2007
 lda #>GATEB
 sta $2006
 lda #<GATEB
 sta $2006
 lda #0
 sta $2007
 sta $2007
 lda #1
 sta drawn
nogd:
 ANIM
 ; sprite 0
 lda py
 asl a
 asl a
 asl a
 asl a
 clc
 adc #19
 TITLESPR
 sta $0200
 lda #1
 sta $0201
 lda #0
 sta $0202
 lda px
 asl a
 asl a
 asl a
 asl a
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
 ; pad: A B Sel Start Up Down Left Right -> bits 7..0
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
 TITLEGATE
 ; A on the key opens the gate
 lda pad
 and #$80
 beq noa
 lda px
 cmp #KX
 bne noa
 lda py
 cmp #KY
 bne noa
 lda #1
 sta gate
noa:
 lda frame
 and #7
 bne done
 lda px
 sta nx
 lda py
 sta ny
 lda pad
 and #$08
 beq nu
 dec ny
 jmp chk
nu: lda pad
 and #$04
 beq nd
 inc ny
 jmp chk
nd: lda pad
 and #$02
 beq nl
 dec nx
 jmp chk
nl: lda pad
 and #$01
 beq done
 inc nx
chk:
 lda nx
 cmp #GX
 bne notg
 lda ny
 cmp #GY
 bne notg
 lda gate
 beq done
 jmp move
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
move: lda nx
 sta px
 lda ny
 sta py
 jsr pitchk
done:
 pla
 tay
 pla
 tax
 pla
irq: rti

pitchk:
 lda py
 asl a
 sta tmp
 lda px
 lsr a
 lsr a
 lsr a
 clc
 adc tmp
 tax
 lda pitmap,x
 sta tmp
 lda px
 and #7
 tax
 lda bits,x
 and tmp
 beq nopit
 lda #SX
 sta px
 lda #SY
 sta py
 inc deaths
nopit: rts

bits: .byte $80,$40,$20,$10,$08,$04,$02,$01
palette: .byte $0F,$00,$2A,$16, $0F,$00,$2A,$16, $0F,$00,$2A,$16, $0F,$00,$2A,$16
 .byte $0F,$27,$27,$27, $0F,$27,$27,$27, $0F,$27,$27,$27, $0F,$27,$27,$27
maze: .byte MAZEBYTES
pitmap: .byte PITBYTES
.org $FFFA
 .word nmi, reset, irq
"""

def build(path, animate=False, title=False):
    src = SRC.replace('MAZEBYTES', ','.join(f'${b:02X}' for b in maze_bytes())).replace('PITBYTES', ','.join(f'${b:02X}' for b in pit_bytes()))
    consts = dict(SX=START[0], SY=START[1], KX=KEY[0], KY=KEY[1], GX=GATE[0], GY=GATE[1])
    head = ''.join(f'{k}={v}\n' for k, v in consts.items())
    head += f'KEYA=${nt_addr(*KEY):04X}\nGATEA=${nt_addr(*GATE):04X}\nGATEB=${nt_addr(*GATE) + 32:04X}\n'
    # CHR: tile 1 solid (colour 1), tile 2 checker (colours 2/3), tile 3 bars (colour 3)
    t0 = bytes(16); t1 = bytes([0xFF] * 8 + [0] * 8)
    t2 = bytes([0xAA, 0x55] * 4 + [0xFF] * 8); t3 = bytes([0xCC] * 8 + [0xCC] * 8)
    draw = ''
    for (x, y) in PITS:
        for k in (0, 32):
            a = nt_addr(x, y) + k
            draw += f' lda #${a >> 8:02X}\n sta $2006\n lda #${a & 255:02X}\n sta $2006\n lda #3\n sta $2007\n sta $2007\n'
    src = src.replace(' PITDRAW\n', draw)
    # animate: the backdrop colour changes every frame, as water and trees shimmer on a real game's map (the agent must not mistake it for travel)
    anim = ' lda #$3F\n sta $2006\n lda #$00\n sta $2006\n lda frame\n and #$0F\n ora #$10\n sta $2007\n' if animate else ''
    src = src.replace(' ANIM\n', anim)
    # title: nothing happens until START, as on almost every real cartridge's title screen; the player is hidden until then
    src = src.replace(' TITLESPR\n', ' ldx started\n bne showspr\n lda #$F8\nshowspr:\n' if title else '')
    src = src.replace(' TITLEGATE\n', ' lda started\n bne go\n lda pad\n and #$10\n beq jdone\n lda #1\n sta started\njdone: jmp done\ngo:\n' if title else '')
    data, sym = rom(head + src, ops(), t0 + t1 + t2 + t3)
    open(path, 'wb').write(data)
    return sym

PITS = []
PITS = pits()

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'maze.nes'
    build(out, animate='--animate' in sys.argv, title='--title' in sys.argv)
    closed, opened = reach(False), reach(True)
    print('\n'.join(''.join('P' if (x, y) in PITS else c for x, c in enumerate(r)) for y, r in enumerate(MAZE)))
    print(f'reachable with gate closed: {len(closed)} cells; with gate open: {len(opened)}; behind the gate: {len(opened - closed)}')
