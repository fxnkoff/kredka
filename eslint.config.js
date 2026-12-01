import pluginVue from 'eslint-plugin-vue'
import {defineConfigWithVueTs, vueTsConfigs} from '@vue/eslint-config-typescript'

export default defineConfigWithVueTs(
    {
        ignores: [
            'dist/**',
            'dist-ssr/**',
            'src-tauri/target/debug/**',
            'src/vite-env.d.ts'
        ]
    },
    pluginVue.configs['flat/essential'],
    vueTsConfigs.recommended,
)
