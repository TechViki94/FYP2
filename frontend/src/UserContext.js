import React, { createContext, useContext, useState } from 'react';

// Create User Context
const UserContext = createContext();

// Custom hook to use UserContext
export const useUser = () => useContext(UserContext);

// Context provider component
export function UserProvider({ children }) {
    const [user, setUser] = useState({
        userId: sessionStorage.getItem('userId') || null,
        email: sessionStorage.getItem('userEmail') || null,
    });

    const login = (userId, email) => {
        sessionStorage.setItem('userId', userId);
        sessionStorage.setItem('userEmail', email);
        setUser({ userId, email });
    };

    const logout = () => {
        sessionStorage.clear();
        setUser({ userId: null, email: null });
    };

    return (
        <UserContext.Provider value={{ user, login, logout }}>
            {children}
        </UserContext.Provider>
    );
}
