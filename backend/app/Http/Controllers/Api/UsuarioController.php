<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Usuario;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Hash;


class UsuarioController extends Controller
{
    // Roles: 1 colaborador, 2 cliente, 3 administrador
    private const ROL_ADMIN = 3;
    private const ROLES_PERSONAL = [1, 3];
    // Lo que un usuario que no es administrador puede cambiar de su propia cuenta (nunca su rol, cliente ni estado)
    private const CAMPOS_PROPIOS = ['nombre', 'apellido', 'correo_personal', 'cargo', 'password'];

    public function index()
    {
        $usuarios = Usuario::with(['rol', 'cliente'])->get();

        return response()->json(['usuarios' => $usuarios, 'status' => 200], 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'rol_id' => 'required|exists:roles,id',
            'cliente_id' => 'nullable|exists:clientes,id', 
            'nombre' => 'required|string|max:100',
            'apellido' => 'required|string|max:100',
            'correo' => ['required', 'email', 'max:150', (int) $request->rol_id === 2 ? 'unique:usuarios,correo' : Usuario::correoDeAccesoLibre()],
            'correo_personal' => 'nullable|email|max:150|unique:usuarios,correo_personal',
            'password' => 'required|string|min:8',
            'cargo' => 'nullable|string|max:100'
        ]);

        if($validator->fails()) return response()->json(['message' => 'Error de validación', 'errors' => $validator->errors(), 'status' => 400], 400);

        $usuario = Usuario::create([
            'rol_id' => $request->rol_id,
            'cliente_id' => $request->cliente_id, 
            'nombre' => $request->nombre,
            'apellido' => $request->apellido,
            'correo' => $request->correo,
            'correo_personal'=> $request->correo_personal,
            'password_hash' => Hash::make($request->password),
            'cargo' => $request->cargo,
            'activo' => true
        ]);

        $usuario->load(['rol', 'cliente']); 

        return response()->json(['message' => 'Usuario creado con éxito', 'usuario' => $usuario, 'status' => 201], 201);
    }

    public function show(Request $request, $id)
    {
        // El personal ve a cualquiera; un cliente, solo su propia cuenta
        $yo = $request->user();
        if (!in_array((int) $yo->rol_id, self::ROLES_PERSONAL, true) && (int) $yo->id !== (int) $id) {
            return response()->json(['message' => 'No tienes permiso para ver este usuario', 'status' => 403], 403);
        }

        $usuario = Usuario::with(['rol', 'cliente'])->find($id);
        if(!$usuario) return response()->json(['message' => 'Usuario no encontrado', 'status' => 404], 404);
        return response()->json(['usuario' => $usuario, 'status' => 200], 200);
    }

    public function update(Request $request, $id)
    {
        // El administrador edita a cualquiera; los demás, solo su propia cuenta y sin tocar rol, cliente ni estado
        $yo = $request->user();
        $esAdmin = (int) $yo->rol_id === self::ROL_ADMIN;
        if (!$esAdmin && (int) $yo->id !== (int) $id) {
            return response()->json(['message' => 'No tienes permiso para modificar este usuario', 'status' => 403], 403);
        }
        if (!$esAdmin) {
            $request->replace($request->only(self::CAMPOS_PROPIOS));
        }

        $usuario = Usuario::find($id);
        if(!$usuario) return response()->json(['message' => 'Usuario no encontrado', 'status' => 404], 404);

        $validator = Validator::make($request->all(), [
            'rol_id' => 'sometimes|required|exists:roles,id',
            'cliente_id' => 'nullable|exists:clientes,id', 
            'nombre' => 'sometimes|required|string|max:100',
            'apellido' => 'sometimes|required|string|max:100',
            'correo' => ['sometimes', 'required', 'email', 'max:150', $usuario->ingresaConCorreo() ? Usuario::correoDeAccesoLibre((int) $id) : 'unique:usuarios,correo,'.$id],
            'correo_personal' => 'nullable|email|max:150|unique:usuarios,correo_personal,'.$id,
            'password' => 'nullable|string|min:8', 
            'cargo' => 'nullable|string|max:100',
            'activo' => 'sometimes|required|boolean'
        ]);

        if($validator->fails()) return response()->json(['message' => 'Error de validación', 'errors' => $validator->errors(), 'status' => 400], 400);

        $datosActualizar = $request->except(['password']);
        if($request->filled('password')){
            $datosActualizar['password_hash'] = Hash::make($request->password);
        }

        $usuario->update($datosActualizar);
        $usuario->load(['rol', 'cliente']); 

        return response()->json(['message' => 'Usuario actualizado correctamente', 'usuario' => $usuario, 'status' => 200], 200);
    }

    public function destroy($id)
    {
        $usuario = Usuario::find($id);
        if(!$usuario) return response()->json(['message' => 'Usuario no encontrado', 'status' => 404], 404);
        
        $usuario->delete();
        return response()->json(['message' => 'Usuario eliminado correctamente', 'status' => 200], 200);
    }
}