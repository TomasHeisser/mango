# 0010. Calcular en lugar de guardar

**Estado:** aceptada al integrar este cambio. Documenta un criterio que se usa desde la etapa 3.

## Contexto
Muchos números dependen de otros: la diferencia de un mes, cuánto debe una persona, con quiénes se divide un fijo. Si se guardan, hay que corregirlos cada vez que cambia algo de lo que dependen.

## Decisión
Se guarda solo lo que una persona anotó o confirmó. Lo que se puede deducir se calcula al mostrarlo.

| Dato | De dónde sale |
|---|---|
| Diferencia de un mes, también cerrado | Del cierre y de sus movimientos |
| Saldo de una persona | De la suma de su lista abierta |
| Cómo se dividió un gasto, y por cuántas partes pagó cada uno | De los montos anotados a cada persona |
| Con quiénes se divide un fijo | De la última vez que se pagó |

## Por qué
| Opción | A favor | En contra |
|---|---|---|
| **Calcular** | No puede quedar desactualizado, y una función nueva sirve también para lo ya cargado | Hay que tener a mano los datos de los que depende |
| Guardar el resultado | Lectura directa | Dos dispositivos sin conexión pueden dejarlo mal, y cada función nueva exige convertir lo guardado |

## Consecuencias
- Una función nueva suele poder agregarse sin cambiar el formato de los datos ni el respaldo.
- Lo que depende de varios documentos se cambia junto, en una sola operación.
- Hay una excepción: el saldo inicial de cada cierre se guarda aparte, porque en el historial importado no siempre era igual al cierre anterior.
- Cuando deducir es ambiguo gana lo anotado. Si las partes no salen de una división exacta, se muestran como montos escritos a mano.
