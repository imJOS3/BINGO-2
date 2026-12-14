import { DataTypes } from "sequelize";
import db from "../database/db.js";
import type { GameModeInstance } from "../types/models.js";

const GameMode = db.define<GameModeInstance>(
  "GameMode",
  {
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "game_modes",
    timestamps: false,
  }
);

export default GameMode;
