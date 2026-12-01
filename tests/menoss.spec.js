// @ts-check
// Pruebas funcionales automatizadas de MENOSS (CP-001 a CP-020)
import { test, expect } from '@playwright/test';

const PASS = 'Clave123*';
const correoUnico = () => `qa_${Date.now()}_${Math.floor(Math.random() * 1e6)}@menoss.test`;

async function registrar(page, nombre, correo, password = PASS) {
  await page.goto('/registro');
  await page.getByLabel('Nombre completo').fill(nombre);
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Registrarme' }).click();
  await page.waitForLoadState();
}

async function login(page, correo, password = PASS) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.waitForLoadState();
}

async function clienteConSesion(page) {
  const correo = correoUnico();
  await registrar(page, 'Ana Ruiz', correo);
  await login(page, correo);
  return correo;
}

test.describe('RF01 - Registro de usuarios', () => {
  test('CP-001 Registro exitoso con datos válidos', async ({ page }) => {
    await registrar(page, 'Ana Ruiz', correoUnico());
    await expect(page.locator('#mensaje')).toHaveText('Registro exitoso');
  });

  test('CP-002 Registro con correo ya registrado', async ({ page }) => {
    const correo = correoUnico();
    await registrar(page, 'Ana Ruiz', correo);
    await registrar(page, 'Otra Persona', correo);
    await expect(page.locator('#mensaje')).toHaveText('El correo ya está registrado');
  });

  test('CP-003 Registro con campos obligatorios vacíos', async ({ page }) => {
    await page.goto('/registro');
    await page.getByRole('button', { name: 'Registrarme' }).click();
    await expect(page).toHaveURL(/\/registro$/);
    expect(await page.locator('#nombre').evaluate(el => el.checkValidity())).toBe(false);
    await expect(page.locator('#mensaje')).toHaveCount(0);
  });

  test('CP-004 Contraseña menor a 8 caracteres (validación del servidor)', async ({ page }) => {
    await page.goto('/registro');
    await page.locator('#password').evaluate(el => el.removeAttribute('minlength'));
    await page.getByLabel('Nombre completo').fill('Ana Ruiz');
    await page.getByLabel('Correo electrónico').fill(correoUnico());
    await page.getByLabel('Contraseña').fill('abc12');
    await page.getByRole('button', { name: 'Registrarme' }).click();
    await expect(page.locator('#mensaje')).toHaveText('Contraseña demasiado corta');
  });
});

test.describe('RF02 - Inicio y cierre de sesión', () => {
  test('CP-005 Inicio de sesión con credenciales correctas', async ({ page }) => {
    await clienteConSesion(page);
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.getByText('Hola, Ana Ruiz')).toBeVisible();
  });

  test('CP-006 Inicio de sesión con contraseña incorrecta', async ({ page }) => {
    const correo = correoUnico();
    await registrar(page, 'Ana Ruiz', correo);
    await login(page, correo, 'Incorrecta99');
    await expect(page.locator('#mensaje')).toHaveText('Correo o contraseña incorrectos');
  });

  test('CP-007 Inicio de sesión con correo no registrado', async ({ page }) => {
    await login(page, 'noexiste@menoss.test', 'Cualquiera1');
    await expect(page.locator('#mensaje')).toHaveText('Correo o contraseña incorrectos');
  });

  test('CP-008 Cierre de sesión', async ({ page }) => {
    await clienteConSesion(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/pedido');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('RF03 a RF06 - Catálogo, búsqueda, filtro y detalle', () => {
  test('CP-009 Visualización del catálogo completo', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#listaProductos .producto')).toHaveCount(9);
  });

  test('CP-010 Búsqueda de producto existente por nombre', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Buscar productos').fill('arroz');
    await expect(page.locator('#listaProductos .producto')).toHaveCount(1);
    await expect(page.locator('#listaProductos .producto h3')).toHaveText('Arroz 1 kg');
  });

  test('CP-011 Búsqueda sin resultados', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Buscar productos').fill('televisor');
    await expect(page.locator('#listaProductos .producto')).toHaveCount(0);
    await expect(page.getByText('No se encontraron productos.')).toBeVisible();
  });

  test('CP-012 Filtrado por categoría Limpieza', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Filtrar productos').selectOption('Limpieza');
    const tarjetas = page.locator('#listaProductos .producto');
    await expect(tarjetas).toHaveCount(3);
    for (const t of await tarjetas.all()) await expect(t).toContainText('Limpieza');
  });

  test('CP-013 Consulta del detalle de un producto', async ({ page }) => {
    await page.goto('/');
    await page.locator('#detalle-2').click();
    await expect(page.locator('#detalle')).toBeVisible();
    await expect(page.locator('#detalleNombre')).toHaveText('Aceite vegetal 1 L');
    await expect(page.locator('#detalleDescripcion')).toHaveText('Aceite vegetal para cocinar.');
    await expect(page.locator('#detallePrecio')).toHaveText('S/ 8.90');
  });
});

test.describe('RF07 y RF08 - Carrito de compras', () => {
  test('CP-014 Agregar producto al carrito actualiza el contador', async ({ page }) => {
    await page.goto('/');
    await page.locator('#agregar-1').click();
    await page.locator('#agregar-1').click();
    await expect(page.locator('#cantidadCarrito')).toHaveText('2');
    await expect(page.locator('#mensaje')).toHaveText('Producto agregado al carrito');
  });

  test('CP-015 Modificar cantidad recalcula subtotal y total', async ({ page }) => {
    await page.goto('/');
    await page.locator('#agregar-2').click();
    await page.goto('/carrito');
    await page.locator('#cantidad-2').fill('3');
    await page.locator('#cantidad-2').blur();
    await expect(page.locator('#subtotal-2')).toHaveText('S/ 26.70');
    await expect(page.locator('#totalCarrito')).toHaveText('S/ 26.70');
  });

  test('CP-016 Cantidad inválida (0) muestra mensaje de error', async ({ page }) => {
    await page.goto('/');
    await page.locator('#agregar-3').click();
    await page.goto('/carrito');
    await page.locator('#cantidad-3').fill('0');
    await page.locator('#cantidad-3').blur();
    await expect(page.locator('#mensaje')).toHaveText('La cantidad debe ser mayor a 0');
    await expect(page.locator('#cantidad-3')).toHaveValue('1');
  });

  test('CP-017 Eliminar producto deja el carrito vacío', async ({ page }) => {
    await page.goto('/');
    await page.locator('#agregar-5').click();
    await page.goto('/carrito');
    await page.locator('#eliminar-5').click();
    await expect(page.getByText('Tu carrito está vacío')).toBeVisible();
  });
});

test.describe('RF09 y RF10 - Pedido y datos de entrega', () => {
  test('CP-018 Acceso al pedido sin sesión redirige al login', async ({ page }) => {
    await page.goto('/pedido');
    await expect(page).toHaveURL(/\/login(;jsessionid=\w+)?$/);
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  });

  test('CP-019 Confirmar pedido con datos de entrega válidos', async ({ page }) => {
    await clienteConSesion(page);
    await page.locator('#agregar-1').click();
    await page.locator('#agregar-7').click();
    await page.goto('/pedido');
    await expect(page.locator('#totalPedido')).toHaveText('S/ 14.00');
    await page.getByLabel('Nombre del destinatario').fill('Ana Ruiz');
    await page.getByLabel('Dirección de entrega').fill('Av. Arequipa 123');
    await page.getByLabel('Distrito').fill('Lince');
    await page.getByLabel('Teléfono').fill('987654321');
    await page.getByRole('button', { name: 'Confirmar pedido' }).click();
    await expect(page.getByRole('heading', { name: '¡Pedido confirmado!' })).toBeVisible();
    await expect(page.locator('#codigo')).toHaveText(/^MEN-\d+$/);
    await expect(page.getByText('TOTAL: S/ 14.00')).toBeVisible();
  });

  test('CP-020 Teléfono inválido es rechazado por el servidor', async ({ page }) => {
    await clienteConSesion(page);
    await page.locator('#agregar-4').click();
    await page.goto('/pedido');
    await page.locator('#telefono').evaluate(el => { el.removeAttribute('pattern'); el.removeAttribute('maxlength'); });
    await page.getByLabel('Nombre del destinatario').fill('Ana Ruiz');
    await page.getByLabel('Dirección de entrega').fill('Av. Arequipa 123');
    await page.getByLabel('Distrito').fill('Lince');
    await page.getByLabel('Teléfono').fill('12ab');
    await page.getByRole('button', { name: 'Confirmar pedido' }).click();
    await expect(page.getByText('Completa correctamente los datos de entrega')).toBeVisible();
  });
});
