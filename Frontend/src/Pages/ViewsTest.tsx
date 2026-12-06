import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

interface StoredUser {
  accessToken?: string;
}

export default function ViewsTest() {
  const navigate = useNavigate();

  useEffect(() => {
    const userString = localStorage.getItem("user");
    if (!userString) {
      navigate("/auth/signin");
      return;
    }

    let user: StoredUser;
    try {
      user = JSON.parse(userString) as StoredUser;
    } catch (error) {
      console.error("Could not read the stored user:", error);
      navigate("/auth/signin");
      return;
    }

    if (!user.accessToken) {
      navigate("/auth/signin");
      return;
    }

    fetch("http://localhost:8080/api/test/all", {
      headers: { "x-access-token": user.accessToken },
    })
      .then((response) => {
        if (!response.ok) navigate("/auth/signin");
      })
      .catch((error: unknown) => {
        console.error("Could not verify the session:", error);
        navigate("/auth/signin");
      });
  }, [navigate]);

  return null;
}
