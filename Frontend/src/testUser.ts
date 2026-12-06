export async function testUser(accessToken: string): Promise<boolean> {
  const myHeaders = new Headers();

  myHeaders.append("x-access-token", accessToken);

  try {
    const response = await fetch("http://localhost:8080/api/test/all", {
      method: "GET",
      headers: myHeaders,
      redirect: "follow",
    });
    return response.ok;
  } catch (error) {
    console.error("Could not verify the session:", error);
    return false;
  }
}
