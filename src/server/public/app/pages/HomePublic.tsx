import { Link } from "react-router-dom";

function Home() {
  return (
    <main className="p-8">
      <h1 className="text-4xl font-bold mb-8">Digimon Card Battle</h1>
      <p className="mb-8">Welcome to the game!</p>

      <div className="space-y-2">
        <Link to="/signin">
          <button className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
            Sign In
          </button>
        </Link>
        <br />
        <Link to="/signup">
          <button className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600">
            Sign Up
          </button>
        </Link>
      </div>
    </main>
  );
}

export default Home;
