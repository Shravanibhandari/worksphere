import "dotenv/config";
import { Redis, type RedisOptions } from "ioredis";

export const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

export const makeRedis = (opts: RedisOptions = {}) => new Redis(redisUrl, opts);
