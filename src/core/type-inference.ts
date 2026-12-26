import type { SchemaField } from './rule-name.js';
import type { RawSchema } from './schema-compiler.js';
import type { TransformedFileList } from './validator.js';
import type { BaseSchema } from '../fluent/v.js';

export type AnySchema = RawSchema | BaseSchema<unknown>;

type Prettify<T> = { [K in keyof T]: T[K] } & {};

type StringNumberToken =
    | 'cast::integer'
    | 'cast::float'
    | 'toInt'
    | 'toFloat'
    | 'integer'
    | 'float'
    | 'number'
    | 'minInt'
    | 'maxInt'
    | 'intBetween'
    | 'minFloat'
    | 'maxFloat'
    | 'floatBetween'
    | 'integer::'
    | 'float::'
    | 'number::';

type StringBooleanToken = 'cast::boolean' | 'toBool' | 'boolean' | 'boolean::';
type StringArrayToken = 'cast::array' | 'toArray' | 'array' | 'array::' | 'minItems' | 'maxItems';
type StringObjectToken = 'cast::object' | 'toObject' | 'object' | 'object::' | 'plainObject';
type StringFileToken =
    'file' | 'minFiles' | 'maxFiles' | 'minFileSize' | 'maxFileSize' | 'fileAccepts' | 'file::';

type ContainsAny<S extends string, Tokens extends string> = Tokens extends string
    ? S extends `${string}${Tokens}${string}`
        ? true
        : never
    : never;

type InferStringFieldType<S extends string> = string extends S
    ? unknown
    : [ContainsAny<S, StringBooleanToken>] extends [never]
      ? [ContainsAny<S, StringNumberToken>] extends [never]
          ? [ContainsAny<S, StringArrayToken>] extends [never]
              ? [ContainsAny<S, StringObjectToken>] extends [never]
                  ? [ContainsAny<S, StringFileToken>] extends [never]
                      ? string
                      : TransformedFileList[]
                  : Record<string, unknown>
              : unknown[]
          : number
      : boolean;

type ObjectNumberKey =
    | 'cast::integer'
    | 'cast::float'
    | 'toInt'
    | 'toFloat'
    | 'integer'
    | 'integer::valid'
    | 'float'
    | 'float::valid'
    | 'number'
    | 'minInt'
    | 'maxInt'
    | 'intBetween'
    | 'minFloat'
    | 'maxFloat'
    | 'floatBetween'
    | 'integer::gt'
    | 'integer::gte'
    | 'integer::lt'
    | 'integer::lte'
    | 'float::gt'
    | 'float::gte'
    | 'float::lt'
    | 'float::lte';

type ObjectBooleanKey = 'cast::boolean' | 'toBool' | 'boolean' | 'boolean::valid';
type ObjectArrayKey =
    'cast::array' | 'toArray' | 'array' | 'array::valid' | 'minItems' | 'maxItems';
type ObjectObjectKey = 'cast::object' | 'toObject' | 'object' | 'object::valid' | 'plainObject';
type ObjectFileKey =
    | 'file'
    | 'file::valid'
    | 'minFiles'
    | 'maxFiles'
    | 'minFileSize'
    | 'maxFileSize'
    | 'fileAccepts';

type HasKey<F, K extends PropertyKey> = Extract<keyof F, K> extends never ? false : true;

type InferObjectFieldType<F extends SchemaField> = F['schema'] extends RawSchema
    ? InferSchema<F['schema']>
    : F['arrayOfSchema'] extends RawSchema
      ? InferSchema<F['arrayOfSchema']>[]
      : HasKey<F, ObjectBooleanKey> extends true
        ? boolean
        : HasKey<F, ObjectNumberKey> extends true
          ? number
          : HasKey<F, ObjectArrayKey> extends true
            ? unknown[]
            : HasKey<F, ObjectObjectKey> extends true
              ? Record<string, unknown>
              : HasKey<F, ObjectFileKey> extends true
                ? TransformedFileList[]
                : string;

export type InferFieldType<F> = F extends string
    ? InferStringFieldType<F>
    : F extends SchemaField
      ? InferObjectFieldType<F>
      : unknown;

type IsStringRequired<S extends string> = string extends S
    ? false
    : S extends `${string}optional${string}`
      ? false
      : S extends `${string}require${string}` | `${string}default(${string}`
        ? true
        : false;

type IsObjectRequired<F extends SchemaField> = F['optional'] extends true
    ? false
    : HasKey<F, 'require' | 'field::require' | 'requireOrNull' | 'default'> extends true
      ? true
      : false;

type IsFieldRequired<F> = F extends string
    ? IsStringRequired<F>
    : F extends SchemaField
      ? IsObjectRequired<F>
      : false;

type RequiredSchemaKeys<T extends RawSchema> = {
    [K in keyof T]: IsFieldRequired<T[K]> extends true ? K : never;
}[keyof T];

type OptionalSchemaKeys<T extends RawSchema> = Exclude<keyof T, RequiredSchemaKeys<T>>;

export type InferSchema<T extends AnySchema> =
    T extends BaseSchema<infer O>
        ? O
        : T extends RawSchema
          ? string extends keyof T
              ? Record<string, unknown>
              : Prettify<
                    { [K in RequiredSchemaKeys<T>]: InferFieldType<T[K]> } & {
                        [K in OptionalSchemaKeys<T>]?: InferFieldType<T[K]>;
                    }
                >
          : never;
