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
      navigate("/404");
      return;
    }

    let user: StoredUser;
    try {
      user = JSON.parse(userString) as StoredUser;
    } catch (error) {
      console.error("Could not read the stored user:", error);
      navigate("/404");
      return;
    }

    if (!user.accessToken) {
      navigate("/404");
      return;
    }

    fetch("http://localhost:8080/api/test/all", {
      headers: { "x-access-token": user.accessToken },
    })
      .then((response) => {
        if (!response.ok) navigate("/404");
      })
      .catch((error: unknown) => {
        console.error("Could not verify the session:", error);
        navigate("/404");
      });
  }, [navigate]);

  return null;
}
