import AppError from './AppError';

interface Field {
  type: 'string' | 'password' | 'number' | 'boolean' | 'date' | 'day' | 'email' | 'url' | 'objectId' | 'labels' | 'subtasks';
  required?: boolean;
  nullable?: boolean;
  min?: number; // length for strings, value for numbers
  max?: number;
  enum?: readonly string[];
}

export type Schema = Record<string, Field>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

class Validator {
  /**
   * Returns only the fields named in the schema, each checked for type.
   * Anything else in the body is dropped, so a request can't set userId,
   * billing or other fields it has no business setting, or pass query operators.
   */
  static pick(body: unknown, schema: Schema): Record<string, any> {
    const data = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const out: Record<string, any> = {};

    for (const [name, rule] of Object.entries(schema)) {
      const value = data[name];
      const blank = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

      if (blank) {
        if (rule.required) throw new AppError(`${name} is required`, 400);
        if (value === undefined) continue;
        if (rule.nullable) out[name] = null;
        else if (rule.type === 'string' || rule.type === 'url') out[name] = '';
        continue;
      }
      out[name] = Validator.value(name, value, rule);
    }
    return out;
  }

  private static value(name: string, value: unknown, rule: Field): unknown {
    const fail = (why: string): never => { throw new AppError(`${name} ${why}`, 400); };

    switch (rule.type) {
      case 'number': {
        if (typeof value !== 'number' || !Number.isFinite(value)) return fail('must be a number');
        if (rule.min !== undefined && value < rule.min) return fail(`must be at least ${rule.min}`);
        if (rule.max !== undefined && value > rule.max) return fail(`must be at most ${rule.max}`);
        return value;
      }
      case 'boolean':
        return typeof value === 'boolean' ? value : fail('must be true or false');
      case 'labels':
        if (!Array.isArray(value) || value.length > 10) return fail('must be a list of at most 10');
        return value.map((l) => Validator.pick(l, { name: { type: 'string', required: true, max: 50 }, color: { type: 'string', max: 20 } }));
      case 'subtasks':
        if (!Array.isArray(value) || value.length > 50) return fail('must be a list of at most 50');
        return value.map((s) => Validator.pick(s, { title: { type: 'string', required: true, max: 255 }, completed: { type: 'boolean' } }));
    }

    if (typeof value !== 'string') return fail('must be text');
    const text = rule.type === 'password' ? value : value.trim();
    if (rule.enum && !rule.enum.includes(text)) return fail(`must be one of: ${rule.enum.join(', ')}`);
    if (rule.min !== undefined && text.length < rule.min) return fail(`must be at least ${rule.min} characters`);
    if (rule.max !== undefined && text.length > rule.max) return fail(`must not exceed ${rule.max} characters`);
    if (rule.type === 'email' && (!EMAIL.test(text) || text.length > 254)) return fail('must be a valid email address');
    if (rule.type === 'url' && !/^https?:\/\/\S+$/i.test(text)) return fail('must start with http:// or https://');
    if (rule.type === 'objectId' && !/^[0-9a-f]{24}$/i.test(text)) return fail('is not a valid id');
    if (rule.type === 'day' && !isDay(text)) return fail('must be a date like 2027-01-31');
    if (rule.type === 'date') {
      const d = new Date(text);
      return Number.isNaN(d.getTime()) ? fail('must be a valid date') : d;
    }
    return text;
  }
}

export default Validator;
