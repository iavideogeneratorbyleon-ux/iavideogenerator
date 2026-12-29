# Cempai.ai • Identidad visual y sistema de diseño

Esta es la referencia canónica para el diseño frontend de Cempai.ai. La
dirección visual aprobada por el Owner en M-C045 orienta las próximas
iteraciones. La implementación vigente y los estándares históricos se
documentan por separado.

## Dirección visual aprobada

- Desarrollar una identidad profesional, creativa y cinematográfica con
  geometría orgánica abstracta inspirada en el cempasúchil. Excluir flores y
  pétalos literales.
- Conservar el concepto de la «C» del logotipo vigente y mantener el modo
  claro (Light Mode) y el modo oscuro (Dark Mode).
- Reutilizar la paleta y la tipografía existentes. Usar gradientes dinámicos,
  curvas en capas, geometría radial y texturas ambientales sutiles según la
  intensidad de cada superficie.

## Paleta de referencia y tipografía

| Referencia | Color |
| --- | --- |
| Carbon | `#0B0F19` |
| Warm Ivory | `#FAF6EF` |
| Cempai Orange | `#FF6B00` |
| Amber | `#F59E0B` |
| Deep Copper | `#9A3412` |
| Glow | `#FB923C` |

Estos colores son referencias existentes. Su asignación a tokens semánticos
y sus valores efectivos por tema requieren reconciliación de la cascada.

Conservar Plus Jakarta Sans para la tipografía de énfasis, Inter para la
interfaz y JetBrains Mono en los usos técnicos que ya emplean tipografía
monoespaciada. Reutilizar los roles tipográficos existentes.

## Familias visuales previstas

| Familia | Uso previsto |
| --- | --- |
| Cempai Flow | Curvas orgánicas superpuestas. |
| Cempai Glow | Iluminación ambiental cálida. |
| Cempai Radiance | Geometría radial abstracta. |
| Cempai Texture | Partículas y texturas sutiles. |
| Cempai Wave | Transiciones entre secciones. |

Cada familia debe funcionar en ambos temas y adaptarse al tamaño de la
pantalla y a distintas intensidades. Implementar progresivamente como
componentes compartidos y reutilizables. Preferir CSS ligero cuando sea
suficiente y evitar dependencias innecesarias.

## Intensidad por superficie

| Superficie | Intensidad |
| --- | --- |
| Landing Page | Alta. |
| Studios | Media-alta. |
| Dashboard | Baja. |
| Wizards | Baja. |
| AI Tools | Media. |
| Generation Modal | Recursos dinámicos controlados. |
| Account and Settings | Mínima. |

Mantener personalidades visuales diferenciadas para Studio Lite,
Studio Memories y Studio Brand dentro de la identidad común. Director
Studio permanece como producto futuro.

## Implementación vigente y trabajo futuro

El frontend activa el tema mediante
[ThemeContext.tsx](../client/src/context/ThemeContext.tsx).
[main.tsx](../client/src/main.tsx) carga
[index.css](../client/src/index.css) y
[styles/globals.css](../client/src/styles/globals.css). Ambas hojas
declaran variables de tema que se superponen. Verificar los valores
efectivos en ambos modos antes de cambiar o consolidar tokens.

La consolidación de tokens y las familias visuales son trabajo futuro.
Al implementarlas, preservar el contraste, la accesibilidad y el
comportamiento del Wizard. Partir de un diseño móvil que se adapte a
pantallas más amplias. Reservar espacio para la expansión de texto al
traducir la interfaz. Respetar `prefers-reduced-motion` con alternativas
estáticas cuando se reduzca el movimiento. Validar estos aspectos en
ambos temas antes de extender un recurso a más superficies.

## Referencia conceptual

Mockup aprobado por el Owner:
`CEMPAI-VISUAL-REFERENCE-DARK-LIGHT-2026-12-29.png`.

SHA-256 esperado:
`a92ee6134fb05f4a0cc606bd80dfa68b80996a601a8885c8bdb325be97db89ad`.

Entrega del archivo original pendiente. Al recibir el PNG exacto, verificar
el digest, conservarlo en `docs/assets/` y añadir un enlace relativo.

El mockup establece la dirección visual. La sustitución del logotipo
vigente, los textos finales de marketing y los recursos de producción
requieren aprobación específica.

## Estándares históricos

Se conserva el respaldo original de diseño y autenticación como registro
histórico. Para determinar el comportamiento actual, consultar el código
y los contratos vigentes.

### Cempa.ai • Design System & Auth Reference Backup

Este documento sirve como respaldo de los estándares visuales, paleta de colores y especificaciones de componentes implementados en la interfaz para mantener la consistencia en futuras iteraciones.

---

#### 🎨 1. Paleta de Colores Oficial (Tema Naranja)
Basada en tonos cálidos y oscuros para un estilo moderno tipo SaaS de IA.

* **Fondo Principal App:** `#0b0f19` (Slate oscuro profundo)
* **Contenedores / Tarjetas (Modales):** `bg-slate-900` con bordes `border-slate-800`
* **Color Primario (Gradiente de Acción):** 
  * Gradiente: `from-orange-500 to-amber-500`
  * Hover: `hover:from-orange-600 hover:to-amber-600`
  * Sombra / Glow: `shadow-lg shadow-orange-500/20`
* **Textos Destacados y Enlaces:** `text-orange-400` (Hover: `text-orange-300`)
* **Campos de Texto (Inputs):** 
  * Fondo: `bg-slate-800/80`
  * Borde base: `border-slate-700`
  * Borde Focus / Anillo: `focus:border-orange-500 focus:ring-1 focus:ring-orange-500`
* **Mensajes de Error:** 
  * Fondo: `bg-red-500/10`
  * Borde: `border-red-500/50`
  * Texto: `text-red-400`

---

#### 📏 2. Espaciados y Geometría (UI Tokens)
* **Radios de Borde (Border Radius):**
  * Modales contenedores: `rounded-2xl`
  * Botones e Inputs: `rounded-xl`
  * Badges / Insignias: `rounded-full` (o `rounded-lg` según el contexto)
* **Efectos Backdrop:** 
  * Modales de autenticación: `backdrop-blur-md bg-black/60`
  * Modales secundarios: `backdrop-blur-sm bg-black/50`
* **Z-Index Hierarchy:**
  * Modales principales y de Auth: `z-50`

---

#### 🔐 3. Características Clave de Autenticación
* **Endpoints Backend (Puerto 3030):**
  * Registro: `POST /api/auth/register` (Valida contraseñas coincidentes y longitud mínima de 6 caracteres).
  * Login: `POST /api/auth/login` (Autentica mediante `bcryptjs` en MongoDB Atlas).
* **Persistencia de Sesión:**
  * Almacenamiento local mediante `localStorage` utilizando la clave `cempa_user_session`.
  * Contexto global administrado por `AuthContext.tsx`.
* **OAuth (Google):**
  * Botón integrado con icono vectorial oficial y estructura preparada para conectar el flujo de Google Provider.
