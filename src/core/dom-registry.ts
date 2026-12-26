import { RuleRegistry } from './registry-core.js';
import { FieldRule } from './rules/field-rules.js';
import { IntegerRule } from './rules/integer-rule.js';
import { FloatRule } from './rules/float-rule.js';
import { StringRule } from './rules/string-rule.js';
import { BooleanRule } from './rules/boolean-rule.js';
import { DateRule } from './rules/date-rule.js';
import { TimeRule } from './rules/time-rule.js';
import { DateTimeRule } from './rules/datetime-rule.js';
import { FileRule } from './rules/file-rules.js';
import { Trimmer } from './processors/trimmer.js';
import { CaseConverter } from './processors/case-converter.js';
import { CastingProcessor } from './processors/casting.js';

/**
 * Create a lightweight RuleRegistry tailored for HTML `<form>` DOM validation
 * (excludes server/JS-only rules like ObjectRule, ArrayRule, NumberRule, and MathProcessor).
 */
export function createDomRegistry(): RuleRegistry {
    return new RuleRegistry([
        new FieldRule(),
        new IntegerRule(),
        new FloatRule(),
        new StringRule(),
        new BooleanRule(),
        new DateRule(),
        new TimeRule(),
        new DateTimeRule(),
        new FileRule(),
        new Trimmer(),
        new Trimmer(true),
        new CaseConverter(),
        new CaseConverter(true),
        new CastingProcessor(),
        new CastingProcessor(true),
    ]);
}
