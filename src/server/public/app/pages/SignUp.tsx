import { useState } from "react";
import { Link } from "react-router-dom";
import { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

const ServerApp = treaty<App>(window.location.origin);

function SignUp() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const { data, error } = await ServerApp.api.auth.signup.post({
      username,
      password,
    });

    if (error) {
      alert("Signup failed");
      return;
    }

    console.log("Signup response:", data);

    if (data?.success) {
      // Redirect to signin after successful signup
      window.location.href = "/u/signin";
    } else {
      alert(data?.message || "Signup failed");
    }
  };

  return (
    <main>
      <h1>Sign Up</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Username:
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </label>
        <br />
        <label>
          Password:
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <br />
        <button type="submit">Sign Up</button>
      </form>
      <p>
        Already have an account? <Link to="/signin">Sign In</Link>
      </p>
    </main>
  );
}

export default SignUp;
