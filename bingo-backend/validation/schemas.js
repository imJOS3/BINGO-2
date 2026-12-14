import { z } from "zod";

// Extra keys are allowed (older clients still send user_id/creator_id, which the
// API ignores). Messages are user-facing, so they stay in Spanish.
const body = (shape) => z.looseObject(shape);

const nickname = z
  .string({ error: "El nombre es obligatorio" })
  .trim()
  .min(2, "El nombre debe tener entre 2 y 20 caracteres")
  .max(20, "El nombre debe tener entre 2 y 20 caracteres");

const gameTime = z.coerce
  .number({ error: "Tiempo no válido" })
  .int("Tiempo no válido")
  .min(3, "El tiempo de ronda va de 3 a 6 minutos")
  .max(6, "El tiempo de ronda va de 3 a 6 minutos");

const gameModeId = z.coerce
  .number({ error: "Modo de juego no válido" })
  .int("Modo de juego no válido")
  .min(1, "Modo de juego no válido")
  .max(9, "Modo de juego no válido");

const flag = z.union(
  [z.boolean(), z.enum(["true", "false", "0", "1"]), z.literal(0), z.literal(1)],
  {
    error: "Valor no válido",
  }
);

// 5x5 matrix; the controller normalizes values and checks at least one cell is on.
const winPattern = z
  .array(z.array(z.unknown()).max(5), { error: "El patrón debe ser una matriz 5x5" })
  .max(5, "El patrón debe ser una matriz 5x5");

const joinKey = z
  .string({ error: "Clave no válida" })
  .max(20, "La clave tiene como máximo 20 caracteres");

const gameFields = {
  game_name: z
    .string({ error: "El nombre de la mesa es obligatorio" })
    .trim()
    .min(1, "El nombre de la mesa es obligatorio")
    .max(50, "El nombre de la mesa tiene como máximo 50 caracteres"),
  game_time: gameTime.optional(),
  game_mode_id: gameModeId.optional(),
  is_public: flag.optional(),
  join_key: joinKey.nullish(),
  win_pattern: winPattern.nullish(),
};

export const schemas = {
  register: body({
    email: z
      .string({ error: "Correo no válido" })
      .trim()
      .max(255)
      .pipe(z.email("Correo no válido")),
    password: z
      .string({ error: "La contraseña es obligatoria" })
      .min(6, "La contraseña debe tener al menos 6 caracteres")
      .max(128, "La contraseña es demasiado larga"),
    nickname,
  }),
  login: body({
    email: z.string({ error: "Correo no válido" }).trim().min(1, "Correo no válido").max(255),
    password: z.string({ error: "La contraseña es obligatoria" }).min(1).max(128),
  }),
  guest: body({ nickname }),
  google: body({
    credential: z.string({ error: "Credencial de Google no válida" }).min(10).max(4096),
  }),
  createGame: body({ ...gameFields, game_status: z.enum(["active"]).optional() }),
  updateGame: body({ ...gameFields, game_name: gameFields.game_name.optional() }),
  restartGame: body({
    game_mode_id: gameModeId.optional(),
    win_pattern: winPattern.nullish(),
    keep_called_numbers: z.boolean().optional(),
  }),
  claimWin: body({ nickname: z.string().max(20).optional() }),
  joinGame: body({ join_key: joinKey.nullish() }),
  generateCard: body({
    game_id: z.coerce.number({ error: "Mesa no válida" }).int().positive("Mesa no válida"),
  }),
  marks: body({
    marked_numbers: z
      .record(z.string().max(12), z.boolean(), { error: "Fichas no válidas" })
      .refine((marks) => Object.keys(marks).length <= 30, "Demasiadas fichas"),
  }),
};
