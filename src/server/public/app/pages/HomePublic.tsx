import { Link } from "react-router-dom";

function Home() {
  return (
    <main>
      <h1>Digimon Card Battle</h1>
      <p>Welcome to the game!</p>
      <div>
        <Link to="/signin">
          <button>Sign In</button>
        </Link>
        <br />
        <Link to="/signup">
          <button>Sign Up</button>
        </Link>
      </div>
    </main>
  );
}

export default Home;
