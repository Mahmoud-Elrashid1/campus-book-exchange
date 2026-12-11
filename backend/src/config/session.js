import connectPgSimple from "connect-pg-simple";
import session from "express-session";
import { pool } from "./database.js";
import { env, validateEnvironment } from "./env.js";

validateEnvironment();

const PgSessionStore = connectPgSimple(session);

export const SESSION_COOKIE_NAME = "connect.sid";

export const sessionMiddleware = session({
  name: SESSION_COOKIE_NAME,
  store: new PgSessionStore({
    pool,
    tableName: "session",
    createTableIfMissing: false,
  }),
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
});
