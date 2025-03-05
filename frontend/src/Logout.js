function Logout() {
    const handleLogout = () => {
        sessionStorage.removeItem('userId');
        sessionStorage.removeItem('userEmail');
        // Optionally navigate to login page or update context
    };

    return (
        <button onClick={handleLogout}>Logout</button>
    );
}

export default Logout;
