
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const JWT_SECRET = process.env.JWT_SECRET;

const JWT_ISSUER = "midleveltrain-api";
const JWT_AUDIENCE = "midleveltrain-client";

const ACCESS_TOKEN_EXPIRES_IN = "15m";
const REFRESH_TOKEN_BYTES = 64;
const REFRESH_TOKEN_EXPIRES_IN_DAYS = 7;

class TokenService {

    createAccessToken = (user) => {
        if (!JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured");
        }

        if (!user || !user._id) {
            throw new Error("Invalid user");
        }

        return jwt.sign(
            { tokenType: "access" },
            JWT_SECRET,
            {
                subject: String(user._id),
                expiresIn: ACCESS_TOKEN_EXPIRES_IN,
                algorithm: "HS256",
                issuer: JWT_ISSUER,
                audience: JWT_AUDIENCE
            }
        );
    };

    verifyAccessToken = (token) => {
        if (!JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured");
        }

        if (typeof token !== "string" || !token.trim()) {
            throw new Error("Token is required");
        }

        const decoded = jwt.verify(token, JWT_SECRET, {
            algorithms: ["HS256"],
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE
        });

        if (
            decoded.tokenType !== "access" ||
            typeof decoded.sub !== "string" ||
            !decoded.sub
        ) {
            throw new Error("Invalid access token");
        }

        return decoded;
    };

    createRefreshToken = () => {
        return crypto.randomBytes(REFRESH_TOKEN_BYTES).toString("hex");
    };

    hashRefreshToken = (token) => {
        if (typeof token !== "string" || !token) {
            throw new Error("Invalid refresh token");
        }

        return crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");
    };

    getRefreshTokenExpiration = () => {
        const expiresAt = new Date();

        expiresAt.setDate(
            expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_IN_DAYS
        );

        return expiresAt;
    };
}

module.exports = new TokenService();
