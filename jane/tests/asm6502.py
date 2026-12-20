"""A small two-pass 6502 assembler for Jane's test cartridges.
Its opcode table comes from Jane's own core (src/core.js OPS/OPNAME, dumped to JSON), so it can only emit opcodes the emulator knows.
Syntax: `label:`  `op operand`  `.org $C000`  `.byte 1,2,$ff`  `.word label`  `name = $10`  `; comment`
Operands: #imm  zp  abs  zp,x  abs,x  abs,y  (zp),y  (zp,x)  (abs)  A  label  #<label  #>label
"""
import json, re

def _num(tok, sym):
    tok = tok.strip()
    if tok.startswith('<'): return _num(tok[1:], sym) & 0xFF
    if tok.startswith('>'): return (_num(tok[1:], sym) >> 8) & 0xFF
    m = re.fullmatch(r'(.+?)([+-])(\d+)', tok)
    if m and not tok.startswith('$'):
        b = _num(m.group(1), sym); return b + int(m.group(3)) if m.group(2) == '+' else b - int(m.group(3))
    if tok.startswith('$'): return int(tok[1:], 16)
    if tok.startswith('%'): return int(tok[1:], 2)
    if tok.isdigit(): return int(tok)
    if tok in sym: return sym[tok]
    raise KeyError(tok)

def assemble(src, ops):
    lines = []
    for raw in src.splitlines():
        ln = raw.split(';')[0].strip()
        if not ln: continue
        while True:
            m = re.match(r'^([A-Za-z_]\w*):\s*(.*)$', ln)
            if not m: break
            lines.append(('label', m.group(1))); ln = m.group(2).strip()
        if ln: lines.append(('ins', ln))
    sym = {}
    def size_mode(mn, opd, final):
        mn = mn.upper()
        if mn in ('BPL', 'BMI', 'BVC', 'BVS', 'BCC', 'BCS', 'BNE', 'BEQ'): return 'rel', 2
        if opd == '' : return ('imp' if mn + ' imp' in ops else 'acc'), 1
        if opd.upper() == 'A': return 'acc', 1
        if opd.startswith('#'): return 'imm', 2
        m = re.fullmatch(r'\((.+)\),\s*[yY]', opd)
        if m: return 'izy', 2
        m = re.fullmatch(r'\((.+),\s*[xX]\)', opd)
        if m: return 'izx', 2
        if re.fullmatch(r'\((.+)\)', opd): return 'ind', 3
        m = re.fullmatch(r'(.+),\s*([xXyY])', opd)
        base, ix = (m.group(1), m.group(2).lower()) if m else (opd, '')
        try: v = _num(base, sym)
        except KeyError:
            if final: raise
            v = 0x1234
        zpm, absm = {'': ('zp', 'abs'), 'x': ('zpx', 'abx'), 'y': ('zpy', 'aby')}[ix]
        if v < 256 and f'{mn} {zpm}' in ops and not base.startswith('!'): return zpm, 2
        return absm, 3
    for final in (False, True):
        pc = 0; out = {}
        for kind, ln in lines:
            if kind == 'label': sym[ln] = pc; continue
            m = re.fullmatch(r'([A-Za-z_]\w*)\s*=\s*(.+)', ln)
            if m: sym[m.group(1)] = _num(m.group(2), sym); continue
            parts = ln.split(None, 1); mn = parts[0]; opd = parts[1].strip() if len(parts) > 1 else ''
            if mn == '.org': pc = _num(opd, sym); continue
            if mn in ('.byte', '.word'):
                for t in opd.split(','):
                    v = _num(t, sym) if final or not re.search(r'[A-Za-z_]', t.strip().lstrip('$')) else 0
                    if mn == '.byte': out[pc] = v & 255; pc += 1
                    else: out[pc] = v & 255; out[pc + 1] = (v >> 8) & 255; pc += 2
                continue
            mode, n = size_mode(mn, opd, final)
            key = f'{mn.upper()} {mode}'
            if key not in ops: raise ValueError(f'no opcode for {ln} ({mode})')
            out[pc] = ops[key]
            if final:
                if mode == 'rel':
                    d = _num(opd, sym) - (pc + 2)
                    if not -128 <= d <= 127: raise ValueError(f'branch out of range: {ln}')
                    out[pc + 1] = d & 255
                elif n > 1:
                    tok = opd.lstrip('#')
                    tok = re.sub(r',\s*[xXyY]\)?$', '', tok).strip('()')
                    tok = re.sub(r',\s*[xX]$', '', tok)
                    v = _num(tok, sym)
                    out[pc + 1] = v & 255
                    if n == 3: out[pc + 2] = (v >> 8) & 255
            pc += n
    return out, sym

def rom(src, ops, chr_bytes=b''):
    out, sym = assemble(src, ops)
    prg = bytearray([0xEA] * 0x4000)
    for a, v in out.items():
        if 0xC000 <= a <= 0xFFFF: prg[a - 0xC000] = v
        else: raise ValueError(f'byte outside PRG: {a:04x}')
    chr_ = bytearray(0x2000); chr_[:len(chr_bytes)] = chr_bytes
    return bytes([0x4E, 0x45, 0x53, 0x1A, 1, 1, 0, 0]) + bytes(8) + bytes(prg) + bytes(chr_), sym
