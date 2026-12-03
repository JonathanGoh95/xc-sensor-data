import exceltec from '../../images/exceltec.png'
// Same logo with the dark-blue lettering recoloured to light grey (orange kept), for dark mode.
import exceltecDark from '../../images/exceltec-dark.png'

export default function Title(){
    return(
    // px-16 on mobile keeps the full-width logo clear of the theme toggle in the top-right corner.
    // Dark mode swaps in the light-lettered logo, since the dark-blue lettering would disappear.
    <div className="flex flex-col items-center justify-center font-bold italic gap-2 w-full px-16 md:px-4">
        <img className="mt-4 hover:cursor-pointer dark:hidden" src={exceltec} alt="Exceltec" onClick={()=>window.location.reload()} ></img>
        <img className="mt-4 hover:cursor-pointer hidden dark:block" src={exceltecDark} alt="Exceltec" onClick={()=>window.location.reload()} ></img>
    </div>
    )
}