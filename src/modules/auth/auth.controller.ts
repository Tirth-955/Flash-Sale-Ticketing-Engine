import type { Request, Response } from "express";
import { loginUser, registerUser } from "./auth.service.js";

export async function registerHandler(req: Request, res: Response) {
    const { email, password } = req.body;
    const user = await registerUser(email, password);

    res.status(201).json({ user });
}

export async function loginHandler(req: Request, res: Response) {
    const { email, password } = req.body;
    const result = await loginUser(email, password);

    res.status(200).json(result);
}
