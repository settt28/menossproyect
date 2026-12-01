package com.menoss.service;

import com.menoss.model.Usuario;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class UsuarioServiceTest {

    private UsuarioService service;

    @BeforeEach
    void setUp() {
        service = new UsuarioService();
    }

    @Test
    @DisplayName("Registro válido y rechazo de correo duplicado")
    void registroYDuplicado() {
        assertEquals("Registro exitoso", service.registrar("Ana", "ana@menoss.pe", "Clave123*"));
        assertEquals("El correo ya está registrado", service.registrar("Ana", "ANA@menoss.pe", "Clave123*"));
    }

    @Test
    @DisplayName("Validaciones de campos, correo y contraseña")
    void validaciones() {
        assertEquals("Todos los campos son obligatorios", service.registrar("", "a@b.pe", "Clave123*"));
        assertEquals("Correo electrónico inválido", service.registrar("Ana", "correo-sin-arroba", "Clave123*"));
        assertEquals("Contraseña demasiado corta", service.registrar("Ana", "b@menoss.pe", "abc"));
    }

    @Test
    @DisplayName("La contraseña se guarda cifrada con BCrypt y el login la valida")
    void passwordCifradaYLogin() {
        service.registrar("Ana", "ana@menoss.pe", "Clave123*");
        Usuario u = service.buscarPorCorreo("ana@menoss.pe");
        assertNotEquals("Clave123*", u.getPassword());
        assertTrue(u.getPassword().startsWith("$2"));
        assertTrue(service.validarLogin("ana@menoss.pe", "Clave123*"));
        assertFalse(service.validarLogin("ana@menoss.pe", "Otra1234"));
        assertFalse(service.validarLogin("noexiste@menoss.pe", "Clave123*"));
    }
}
