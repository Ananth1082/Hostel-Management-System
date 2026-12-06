import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { Label } from "@/Components/ui/label";
import { ChangeEvent, FormEvent, useState } from "react";

import { Link, useNavigate } from "react-router-dom";
import { Toaster, toast } from "sonner";
function Signup() {
  const [formData, setFormData] = useState({
    usn:"",
    username: "",
    email: "",
    password: "",
  });
  const navigate = useNavigate()
  const [statusMessage, setStatusMessage] = useState("");
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };
  const handleSignup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage("");

    try {
      const response = await fetch("http://localhost:8080/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorMessage = await response.text();
        throw new Error(errorMessage);
      }

      setStatusMessage("Signup successful");
      toast.success("Signup successful");
      navigate("/auth/signin");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Signup failed";
      setStatusMessage(message);
      toast.error("Signup failed", { description: message });
    }
  };

  return (
    <div className="w-full h-full lg:grid  lg:grid-cols-1 ">
      <div className="flex items-center justify-center py-12">
        <div className="mx-auto grid w-[400px] border-2 px-10 py-4 gap-6">
          <div className="grid gap-2 text-center">
            <h1 className="text-3xl font-bold">Sign up</h1>
            <p className="text-balance text-muted-foreground">
              Enter your email below to create your account
            </p>
            {statusMessage && <p role="status">{statusMessage}</p>}
          </div>
          <form className="grid gap-4" onSubmit={handleSignup}>
          <div className="grid gap-2">
              <Label htmlFor="USN">USN</Label>
              <Input
                type="text"
                id="usn"
                name="usn"
                value={formData.usn}
                onChange={handleChange}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="Username">Username</Label>
              <Input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="Username">email</Label>
              <Input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center">
                <Label htmlFor="password">Password</Label>
              </div>
              <Input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>
            <Button className="w-full" type="submit">
              Sign up
            </Button>
            <Button variant="outline" className="w-full">
              Sign up with Google
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
             Have an account?{" "}
             <Link to='/auth/signin' className="underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>

      <div className="hidden bg-muted lg:block"></div>
      <Toaster position="top-center" />
    </div>
  );
}
export { Signup };