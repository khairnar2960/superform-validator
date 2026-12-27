import React from 'react';
import { v, type InferFluent } from 'superform-validator/fluent';
import { useForm } from 'superform-validator/react/fluent';

const SignupSchema = v.object({
    email: v.string().trim().lowercase().email(),
    age: v.number({ coerce: true }).int().min(18),
    role: v.enum(['user', 'admin'] as const).default('user'),
});

type SignupValues = InferFluent<typeof SignupSchema>;

export function FluentSignupForm() {
    const { values, errors, setFieldValue, handleSubmit, reset } = useForm(SignupSchema, {
        initialValues: { email: '', age: '', role: 'user' },
        validateOnBlur: true,
    });

    const onValid = (data: SignupValues) => {
        console.log('Validated signup payload:', data);
    };

    return (
        <form onSubmit={handleSubmit(onValid)} noValidate>
            <div>
                <input
                    name="email"
                    value={String(values.email ?? '')}
                    onChange={(e) => setFieldValue('email', e.target.value)}
                    placeholder="Email"
                />
                {errors.email && <span>{errors.email}</span>}
            </div>

            <div>
                <input
                    name="age"
                    type="number"
                    value={String(values.age ?? '')}
                    onChange={(e) => setFieldValue('age', e.target.value)}
                    placeholder="Age"
                />
                {errors.age && <span>{errors.age}</span>}
            </div>

            <button type="submit">Create Account</button>
            <button type="button" onClick={() => reset()}>
                Reset
            </button>
        </form>
    );
}
