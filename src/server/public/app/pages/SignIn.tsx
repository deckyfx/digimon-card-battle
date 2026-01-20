import { useState } from "react";
import { Link } from "react-router-dom";
import { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";

const ServerApp = treaty<App>(window.location.origin);

function SignIn() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const { data, error } = await ServerApp.api.auth.signin.post({
      username,
      password,
    });

    if (error) {
      alert("Signin failed");
      return;
    }

    console.log("Signin response:", data);

    if (data?.success) {
      // Redirect to game after successful signin
      window.location.href = "/game";
    } else {
      alert(data?.message || "Signin failed");
    }
  };

  return (
    <main>
      <h1>Sign In</h1>
      <img src="/assets/sample.png" alt="Test" style={{ maxWidth: "200px" }} />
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
        <button type="submit">Sign In</button>
      </form>
      <p>
        Don't have an account? <Link to="/signup">Sign Up</Link>
      </p>
    </main>
  );
}

export default SignIn;
