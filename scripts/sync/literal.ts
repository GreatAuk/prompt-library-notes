// Reads a JavaScript literal (object, array, string, number, boolean, null) out of source code.
// The official page compiles the PromptLibrary data into plain literals; anything else is an error.

export type Literal = string | number | boolean | null | Literal[] | { [key: string]: Literal }

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', '0': '\0' }

export function readLiteral(src: string, start: number): Literal {
  let i = start

  const fail = (what: string): never => {
    throw new Error(`${what} at ${i}: ${JSON.stringify(src.slice(i, i + 40))}`)
  }
  const skipSpace = () => {
    while (i < src.length && /\s/.test(src[i])) i++
  }

  function string(): string {
    const quote = src[i++]
    let out = ''
    while (src[i] !== quote) {
      if (i >= src.length) fail('unterminated string')
      if (quote === '`' && src.startsWith('${', i)) fail('template expression')
      if (src[i] === '\\') {
        const c = src[i + 1]
        if (c === 'u') {
          const m = /^u\{([0-9a-fA-F]+)\}|^u([0-9a-fA-F]{4})/.exec(src.slice(i + 1, i + 10)) ?? fail('bad unicode escape')
          out += String.fromCodePoint(parseInt(m[1] ?? m[2], 16))
          i += 1 + m[0].length
          continue
        }
        if (c === '\n') {
          i += 2
          continue
        }
        out += ESCAPES[c] ?? c
        i += 2
      } else out += src[i++]
    }
    i++
    return out
  }

  function value(): Literal {
    skipSpace()
    const c = src[i]
    if (c === '[') {
      i++
      const arr: Literal[] = []
      for (;;) {
        skipSpace()
        if (src[i] === ']') {
          i++
          return arr
        }
        arr.push(value())
        skipSpace()
        if (src[i] === ',') i++
        else if (src[i] !== ']') fail('expected , or ]')
      }
    }
    if (c === '{') {
      i++
      const obj: Record<string, Literal> = {}
      for (;;) {
        skipSpace()
        if (src[i] === '}') {
          i++
          return obj
        }
        let key: string
        if (src[i] === '"' || src[i] === "'" || src[i] === '`') key = string()
        else {
          const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 100)) ?? fail('expected key')
          key = m[0]
          i += key.length
        }
        skipSpace()
        if (src[i] !== ':') fail('expected :')
        i++
        obj[key] = value()
        skipSpace()
        if (src[i] === ',') i++
        else if (src[i] !== '}') fail('expected , or }')
      }
    }
    if (c === '"' || c === "'" || c === '`') return string()
    const m = /^(?:-?\d+(?:\.\d+)?|true|false|null)(?![\w$])/.exec(src.slice(i, i + 30)) ?? fail('expected a literal')
    i += m[0].length
    return JSON.parse(m[0]) as Literal
  }

  return value()
}
