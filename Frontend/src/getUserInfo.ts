import type { NavigateFunction } from "react-router-dom";

interface UserInfo {
  id: string;
  username: string;
}

export function getUserInfo(navigate: NavigateFunction): UserInfo {
  const userStr = localStorage.getItem("user");
  if (!userStr) {
    navigate("/auth/signin");
    throw new Error("No signed-in user was found.");
  }

  const user: unknown = JSON.parse(userStr);
  if (
    typeof user !== "object" ||
    user === null ||
    !("id" in user) ||
    typeof user.id !== "string" ||
    !("username" in user) ||
    typeof user.username !== "string"
  ) {
    navigate("/auth/signin");
    throw new Error("The stored user data is invalid.");
  }

  return { id: user.id, username: user.username };
}