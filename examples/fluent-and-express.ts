import express, { type Response } from 'express';
import { v } from 'superform-validator/fluent';
import { validateBody, validateParams, type ValidatedRequest } from 'superform-validator/express';

const paramsSchema = { id: 'require|integer|cast::integer' } as const;
const bodySchema = v.object({
    email: v.string().trim().lowercase().email(),
    age: v.number({ coerce: true }).int().min(18),
    role: v.enum(['user', 'admin'] as const).default('user'),
});

const app = express();
app.use(express.json());

app.put(
    '/users/:id',
    validateParams(paramsSchema),
    validateBody(bodySchema),
    (
        req: ValidatedRequest<{ params: typeof paramsSchema; body: typeof bodySchema }>,
        res: Response,
    ) => {
        const { id } = req.validated.params;
        const { email, age, role } = req.validated.body;
        res.json({ id, email, age, role });
    },
);

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});
